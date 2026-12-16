/**
 * The records client: the one place through which the web client creates,
 * signs, sends and reads records and subscribes to live changes.
 *
 * Framework-free. The React hook in apps/web adds the x-ray report.
 */
import type {
  ApiErrorBody,
  FileInfo,
  IdentityInfo,
  InstanceInfo,
  QueryResult,
  RecordItem,
  RecordQuery,
  RecordTombstone,
} from '../api.js';
import { createSignedCode } from '../codes.js';
import { createRecord } from '../create.js';
import type { Visibility } from '../define.js';
import type { SignedRecord } from '../envelope.js';
import type { Signer } from '../keys.js';
import type { BodyOf, RecordTypeKey } from '../registry.js';

/** Who signs: an identity and the device key that belongs to it. */
export interface ClientIdentity {
  identity: string;
  signer: Signer;
}

export interface RecordsClientOptions {
  /** Base URL of the server. Default: same origin. */
  baseUrl?: string;
  fetch?: typeof fetch;
  /** Gives the current identity. Called before every write and private read. */
  identity?: () => Promise<ClientIdentity | null>;
  /** EventSource implementation, for tests. Default: global EventSource. */
  eventSource?: typeof EventSource;
}

export interface CreateOptions {
  instance: string;
  actingFor?: string;
  visibility?: Visibility;
  audience?: string[];
  expiresAt?: string | null;
}

export class RecordsApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly issues: { path: string; message: string }[] = [],
  ) {
    super(message);
    this.name = 'RecordsApiError';
  }
}

export interface StreamFilter {
  type?: string | string[];
  instance?: string | string[];
}

const SESSION_TTL_SECONDS = 300;

interface StreamListener {
  matches: (item: RecordItem) => boolean;
  onItem: (item: RecordItem) => void;
  onError: ((event: Event) => void) | undefined;
}

interface StreamChannel {
  listeners: Set<StreamListener>;
  source: EventSource | null;
  lastEventId: string | null;
  retry: ReturnType<typeof setTimeout> | null;
  closing: ReturnType<typeof setTimeout> | null;
  closed: boolean;
}

function asSet(value: string | string[] | undefined): Set<string> | null {
  if (value === undefined) return null;
  const items = (Array.isArray(value) ? value : value.split(',')).map((v) => v.trim());
  return items.filter(Boolean).length ? new Set(items.filter(Boolean)) : null;
}

function list(value: string | string[] | undefined): string | undefined {
  if (value === undefined) return undefined;
  return Array.isArray(value) ? value.join(',') : value;
}

export class RecordsClient {
  private readonly channels = new Map<string, StreamChannel>();
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly identityProvider: (() => Promise<ClientIdentity | null>) | undefined;
  private readonly eventSourceImpl: typeof EventSource | undefined;
  private session: { identity: string; key: string; token: string; until: number } | null = null;
  private readonly createdListeners = new Set<(item: RecordItem) => void>();

  constructor(options: RecordsClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? '').replace(/\/$/, '');
    this.fetchImpl = options.fetch ?? ((...args) => globalThis.fetch(...args));
    this.identityProvider = options.identity;
    this.eventSourceImpl = options.eventSource ?? globalThis.EventSource;
  }

  /** Creates, signs and sends a record. Returns it as the server stored it. */
  async create<K extends RecordTypeKey>(
    typeKey: K,
    body: BodyOf<K>,
    options: CreateOptions,
  ): Promise<RecordItem> {
    const who = await this.requireIdentity();
    const record = await createRecord(typeKey, body, {
      ...options,
      author: who.identity,
      signer: who.signer,
    });
    return this.submit(record);
  }

  /** Sends an already signed record. */
  async submit(record: SignedRecord): Promise<RecordItem> {
    const item = await this.request<RecordItem>('/api/records', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    });
    for (const listener of this.createdListeners) listener(item);
    return item;
  }

  /** Called after every successful create or submit. For the x-ray. */
  onCreated(listener: (item: RecordItem) => void): () => void {
    this.createdListeners.add(listener);
    return () => this.createdListeners.delete(listener);
  }

  /**
   * Reads records. Public ones for everybody; non-public ones only when the
   * current identity is the author or in the audience (the request is signed).
   */
  async query(query: RecordQuery = {}): Promise<QueryResult> {
    const params = new URLSearchParams();
    const set = (key: string, value: string | number | undefined) => {
      if (value !== undefined && value !== '') params.set(key, String(value));
    };
    set('type', list(query.type));
    set('instance', list(query.instance));
    set('author', query.author);
    set('actingFor', query.actingFor);
    set('subject', query.subject);
    set('since', query.since);
    set('until', query.until);
    set('bbox', query.bbox?.join(','));
    set('limit', query.limit);
    set('cursor', query.cursor);
    set('order', query.order);
    return this.request<QueryResult>(`/api/records?${params}`, {
      headers: await this.authHeaders(),
    });
  }

  /** One record by hash. Returns a tombstone for expired, retracted or purged records. */
  async get(hash: string): Promise<RecordItem | RecordTombstone> {
    const res = await this.fetchImpl(`${this.baseUrl}/api/records/${encodeURIComponent(hash)}`, {
      headers: await this.authHeaders(),
      credentials: 'same-origin',
    });
    if (res.status === 410) return (await res.json()) as RecordTombstone;
    return this.parse<RecordItem>(res);
  }

  /**
   * Live changes over Server-Sent Events. Calls `onItem` for every new record
   * that matches. Returns a function that stops the subscription.
   * EventSource reconnects by itself and the server resumes from the last event id.
   *
   * Public records by default. With `private: true` the stream also carries
   * non-public records for the current identity; EventSource cannot send
   * headers, so a short signed session code goes into the URL and the client
   * reconnects with a fresh one when the server closes the stream.
   */
  subscribe(
    filter: StreamFilter & { private?: boolean },
    onItem: (item: RecordItem) => void,
    onError?: (event: Event) => void,
  ): () => void {
    if (!this.eventSourceImpl) throw new Error('Tohle prostředí nemá EventSource.');
    const types = asSet(filter.type);
    const instances = asSet(filter.instance);
    const wantsPrivate = filter.private === true;
    const listener: StreamListener = {
      matches: (item) =>
        (wantsPrivate || item.record.visibility === 'public') &&
        (!types || types.has(item.record.$type)) &&
        (!instances || instances.has(item.instance)),
      onItem,
      onError,
    };
    let stopped = false;
    let leave: (() => void) | null = null;
    void (async () => {
      // One connection per page: with an identity everything goes through its
      // signed stream (it carries public records too); without one, the public stream.
      let who: ClientIdentity | null;
      try {
        who = this.identityProvider ? await this.identityProvider() : null;
      } catch {
        who = null;
      }
      if (stopped) return;
      leave = who
        ? this.joinChannel(`private:${who.identity}`, true, listener)
        : this.joinChannel('public', false, listener);
    })();
    return () => {
      stopped = true;
      leave?.();
    };
  }

  /**
   * All subscriptions of a page share one connection. Browsers allow only about
   * six connections to a server over HTTP/1.1, shared by all tabs, so a stream
   * per list would block every other request. The server sends everything the
   * viewer may see and the filter of each subscription runs here.
   */
  private joinChannel(key: string, isPrivate: boolean, listener: StreamListener): () => void {
    let channel = this.channels.get(key);
    if (!channel) {
      const created: StreamChannel = {
        listeners: new Set(),
        source: null,
        lastEventId: null,
        retry: null,
        closing: null,
        closed: false,
      };
      channel = created;
      this.channels.set(key, created);
      void this.openChannel(created, isPrivate);
    }
    if (channel.closing) {
      clearTimeout(channel.closing);
      channel.closing = null;
    }
    channel.listeners.add(listener);
    const joined = channel;
    return () => {
      joined.listeners.delete(listener);
      if (joined.listeners.size > 0 || joined.closed || joined.closing) return;
      // A short grace period: screens often unsubscribe and subscribe again at once.
      joined.closing = setTimeout(() => {
        joined.closing = null;
        if (joined.listeners.size > 0) return;
        joined.closed = true;
        if (joined.retry) clearTimeout(joined.retry);
        joined.source?.close();
        if (this.channels.get(key) === joined) this.channels.delete(key);
      }, 500);
    };
  }

  private async openChannel(channel: StreamChannel, isPrivate: boolean): Promise<void> {
    const EventSourceImpl = this.eventSourceImpl;
    if (!EventSourceImpl || channel.closed) return;
    const params = new URLSearchParams();
    if (channel.lastEventId) params.set('lastEventId', channel.lastEventId);
    if (isPrivate) {
      try {
        const auth = (await this.authHeaders(true)).Authorization;
        if (auth) params.set('auth', auth.slice('Signed '.length));
      } catch {
        // No identity yet: try again in a moment.
        channel.retry = setTimeout(() => void this.openChannel(channel, isPrivate), 3000);
        return;
      }
    }
    if (channel.closed) return;
    const current = new EventSourceImpl(`${this.baseUrl}/api/records/stream?${params}`, {
      withCredentials: true,
    });
    channel.source = current;
    current.addEventListener('record', (event) => {
      const message = event as MessageEvent<string>;
      if (message.lastEventId) channel.lastEventId = message.lastEventId;
      const item = JSON.parse(message.data) as RecordItem;
      for (const listener of [...channel.listeners]) {
        if (listener.matches(item)) listener.onItem(item);
      }
    });
    current.addEventListener('error', (event) => {
      for (const listener of [...channel.listeners]) listener.onError?.(event);
      // Closed for good (e.g. an expired session code): open a new one.
      if (current.readyState === 2 && !channel.closed) {
        current.close();
        channel.retry = setTimeout(() => void this.openChannel(channel, isPrivate), 3000);
      }
    });
  }

  /** Uploads a photo or short video. Returns its hash, to put into a record as `media`. */
  async uploadFile(file: Blob): Promise<FileInfo> {
    return this.request<FileInfo>('/api/files', {
      method: 'POST',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        ...(await this.authHeaders(true)),
      },
      body: file,
    });
  }

  fileUrl(hash: string): string {
    return `${this.baseUrl}/api/files/${hash}`;
  }

  instances(): Promise<InstanceInfo[]> {
    return this.request<{ instances: InstanceInfo[] }>('/api/instances').then((r) => r.instances);
  }

  identityInfo(identity: string): Promise<IdentityInfo> {
    return this.request<IdentityInfo>(`/api/identities/${encodeURIComponent(identity)}`);
  }

  private async requireIdentity(): Promise<ClientIdentity> {
    const who = this.identityProvider ? await this.identityProvider() : null;
    if (!who)
      throw new RecordsApiError(0, 'no_identity', 'Nejdřív je potřeba identita v tomhle zařízení.');
    return who;
  }

  /** `Authorization: Signed <code>`, a short-lived signed code proving the identity. */
  private async authHeaders(required = false): Promise<Record<string, string>> {
    const who = this.identityProvider ? await this.identityProvider() : null;
    if (!who) {
      if (required) await this.requireIdentity();
      return {};
    }
    const now = Date.now();
    if (
      !this.session ||
      this.session.identity !== who.identity ||
      this.session.key !== who.signer.key ||
      this.session.until < now + 30_000
    ) {
      const token = await createSignedCode('session', { identity: who.identity }, who.signer, {
        ttlSeconds: SESSION_TTL_SECONDS,
      });
      this.session = {
        identity: who.identity,
        key: who.signer.key,
        token,
        until: now + SESSION_TTL_SECONDS * 1000,
      };
    }
    return { Authorization: `Signed ${this.session.token}` };
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      credentials: 'same-origin',
      ...init,
    });
    return this.parse<T>(res);
  }

  private async parse<T>(res: Response): Promise<T> {
    const body = (await res.json().catch(() => null)) as unknown;
    if (!res.ok) {
      const error = (body ?? {}) as Partial<ApiErrorBody>;
      throw new RecordsApiError(
        res.status,
        error.error ?? 'http_error',
        error.message ?? `Server odpověděl ${res.status}.`,
        error.issues ?? [],
      );
    }
    return body as T;
  }
}

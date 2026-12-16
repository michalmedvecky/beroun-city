/**
 * A pretend phone: its own device key and identity, a cookie from the access code,
 * a live connection and signed requests. Used by the load script.
 */
import { crc32, deflateSync } from 'node:zlib';
import {
  createRecord,
  createSignedCode,
  generateDeviceKey,
  identityIdForKey,
  signerFromKeyPair,
  type BodyOf,
  type RecordTypeKey,
} from '@beroun/records';

export interface Timed<T> {
  ms: number;
  status: number;
  body: T;
}

export class Phone {
  cookie = '';
  identity = '';
  private signer!: Awaited<ReturnType<typeof signerFromKeyPair>>;

  constructor(
    readonly base: string,
    private readonly code: string,
    readonly index: number,
  ) {}

  async start(): Promise<void> {
    const login = await fetch(`${this.base}/api/access`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: this.code }),
    });
    if (!login.ok) throw new Error(`Přístupový kód nesedí (${login.status})`);
    this.cookie = (login.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
    this.signer = await signerFromKeyPair(await generateDeviceKey());
    this.identity = await identityIdForKey(this.signer.key);
    await this.create('identity', { nickname: `Zátěž ${this.index}` });
    const setup = await this.request('POST', '/api/identity/personas/setup', {
      json: { persona: 'parent' },
    });
    if (setup.status !== 200) throw new Error(`personas/setup ${setup.status}`);
  }

  async signedHeader(): Promise<string> {
    return `Signed ${await createSignedCode('session', { identity: this.identity }, this.signer, { ttlSeconds: 300 })}`;
  }

  async request(
    method: string,
    path: string,
    options: { json?: unknown; bytes?: Uint8Array; mime?: string } = {},
  ): Promise<Timed<unknown>> {
    const headers: Record<string, string> = {
      Cookie: this.cookie,
      Authorization: await this.signedHeader(),
    };
    let body: string | Uint8Array | undefined;
    if (options.json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.json);
    } else if (options.bytes) {
      headers['Content-Type'] = options.mime ?? 'application/octet-stream';
      body = options.bytes;
    }
    const started = performance.now();
    const res = await fetch(`${this.base}${path}`, { method, headers, body: body as never });
    const text = await res.text();
    const ms = performance.now() - started;
    let parsed: unknown = text;
    try {
      parsed = JSON.parse(text);
    } catch {
      // not JSON
    }
    return { ms, status: res.status, body: parsed };
  }

  async create<K extends RecordTypeKey>(
    type: K,
    body: BodyOf<K>,
    expiresAt?: string | null,
  ): Promise<Timed<unknown>> {
    const record = await createRecord(type, body, {
      instance: 'beroun',
      author: this.identity,
      signer: this.signer,
      ...(expiresAt !== undefined ? { expiresAt } : {}),
    });
    return this.request('POST', '/api/records', { json: record });
  }

  /** Opens the live connection. Calls `onRecord` with the raw event text of each record. */
  async listen(onRecord: (data: string, at: number) => void, signal: AbortSignal): Promise<void> {
    const res = await fetch(`${this.base}/api/records/stream?type=city.beroun.feed.post`, {
      headers: { Cookie: this.cookie, Authorization: await this.signedHeader() },
      signal,
    });
    if (!res.ok || !res.body) throw new Error(`stream ${res.status}`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true });
      let end: number;
      while ((end = buffer.indexOf('\n\n')) >= 0) {
        const block = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        const event = /^event: (.*)$/m.exec(block)?.[1];
        const data = /^data: (.*)$/m.exec(block)?.[1];
        if (event === 'record' && data) onRecord(data, Date.now());
      }
    }
  }
}

/** An incompressible PNG of about `bytes` bytes, like a phone photo (valid file, random pixels). */
export function fakePhoto(bytes: number, seed: number): Uint8Array {
  const width = 256;
  const height = Math.max(8, Math.round(bytes / (width * 3)));
  const raw = Buffer.alloc((width * 3 + 1) * height);
  let state = seed * 2654435761 + 1;
  for (let i = 0; i < raw.length; i++) {
    state = (state * 1664525 + 1013904223) >>> 0;
    raw[i] = state >>> 24;
  }
  for (let y = 0; y < height; y++) raw[y * (width * 3 + 1)] = 0; // filter type none
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', header),
      chunk('IDAT', deflateSync(raw, { level: 0 })),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
}

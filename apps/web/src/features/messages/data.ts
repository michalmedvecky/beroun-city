import { RecordTypes, type BodyOf, type RecordItem } from '@beroun/records';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { recordsClient } from '../../records/client';
import { useIdentity } from '../../identity/useIdentity';
import { useNicknames, nameOf } from '../../identity/data';
import { decodePayload, type MessageAbout, type MessagePayload } from './payload';

const MONTH_SECONDS = 30 * 24 * 3600;

// ------------------------------------------------------------------ settings

export interface MessagesConfig {
  expirySeconds: number;
  encryption: 'none';
}

let configPromise: Promise<MessagesConfig> | null = null;

/** How long messages live and whether they are encrypted. Asked once. */
export function loadMessagesConfig(): Promise<MessagesConfig> {
  configPromise ??= fetch('/api/messages/config', { credentials: 'same-origin' })
    .then((res) => (res.ok ? (res.json() as Promise<MessagesConfig>) : Promise.reject(res)))
    .catch(() => {
      configPromise = null;
      return { expirySeconds: MONTH_SECONDS, encryption: 'none' as const };
    });
  return configPromise;
}

export function useMessagesConfig(): MessagesConfig {
  const [config, setConfig] = useState<MessagesConfig>({
    expirySeconds: MONTH_SECONDS,
    encryption: 'none',
  });
  useEffect(() => {
    let active = true;
    void loadMessagesConfig().then((next) => active && setConfig(next));
    return () => {
      active = false;
    };
  }, []);
  return config;
}

/** `expiresAt` for a new message: only set when the demo shortened the lifetime. */
export async function messageExpiry(): Promise<{ expiresAt?: string }> {
  const { expirySeconds } = await loadMessagesConfig();
  return expirySeconds >= MONTH_SECONDS
    ? {}
    : { expiresAt: new Date(Date.now() + expirySeconds * 1000).toISOString() };
}

let medvedPromise: Promise<string | null> | null = null;

/** The identity of the assistant (Medvěd), who can be invited into a conversation. */
export function loadMedvedDid(): Promise<string | null> {
  medvedPromise ??= fetch('/api/instances', { credentials: 'same-origin' })
    .then((res) => res.json() as Promise<{ agents?: { role: string; did: string }[] }>)
    .then((body) => body.agents?.find((agent) => agent.role === 'assistant')?.did ?? null)
    .catch(() => {
      medvedPromise = null;
      return null;
    });
  return medvedPromise;
}

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ------------------------------------------------------------------ messages

export interface Message {
  hash: string;
  conversation: string;
  author: string;
  /** The institution the author wrote for, if any. */
  actingFor: string | null;
  audience: string[];
  createdAt: string;
  receivedAt: string;
  expiresAt: string | null;
  payload: MessagePayload;
  item: RecordItem;
}

export function toMessage(item: RecordItem): Message | null {
  if (item.record.$type !== RecordTypes.messageEnvelope.type) return null;
  const body = item.record.body as BodyOf<'messageEnvelope'>;
  return {
    hash: item.hash,
    conversation: body.conversation,
    author: item.record.author,
    actingFor: item.record.actingFor ?? null,
    audience: item.record.audience ?? [],
    createdAt: item.record.createdAt,
    receivedAt: item.receivedAt,
    expiresAt: item.record.expiresAt,
    payload: decodePayload(body.payload),
    item,
  };
}

function byTime(a: Message, b: Message): number {
  return a.receivedAt.localeCompare(b.receivedAt) || a.hash.localeCompare(b.hash);
}

export interface EnvelopeFilter {
  /** One conversation (asked from the server by its subject). Without it: everything I may read. */
  conversation?: string;
  /** Extra filter in the client, e.g. for seeded conversations with older names. */
  predicate?: (message: Message) => boolean;
}

/**
 * Messages I may read, live. The server only gives me what is addressed to me,
 * written by me, or written for an institution I belong to. Messages past
 * their time disappear here without a reload.
 */
export function useEnvelopes(filter: EnvelopeFilter = {}) {
  const { identity, status } = useIdentity();
  const { conversation, predicate } = filter;
  // One object per "what am I reading": state from an older one is ignored, so nothing leaks between identities.
  const scope = useMemo(() => ({}), [identity, status, conversation, predicate]); // eslint-disable-line react-hooks/exhaustive-deps
  const [state, setState] = useState<{
    scope: object;
    messages: Message[];
    loaded: boolean;
    error: string | null;
  }>({ scope, messages: [], loaded: false, error: null });

  useEffect(() => {
    if (status !== 'ready' || !identity) return;
    let active = true;
    const keep = (message: Message | null): message is Message =>
      !!message &&
      (!conversation || message.conversation === conversation || !!predicate) &&
      (!predicate || predicate(message));
    const update = (
      change: (current: Message[]) => Message[],
      patch: { loaded?: boolean; error?: string | null } = {},
    ) =>
      setState((current) => {
        const base =
          current.scope === scope
            ? current
            : { ...current, scope, messages: [], loaded: false, error: null };
        return { ...base, ...patch, messages: change(base.messages) };
      });
    const add = (incoming: Message[]) => (current: Message[]) => {
      const seen = new Set(current.map((m) => m.hash));
      const fresh = incoming.filter((m) => !seen.has(m.hash));
      return fresh.length ? [...current, ...fresh].sort(byTime) : current;
    };
    recordsClient
      .query({
        type: RecordTypes.messageEnvelope.type,
        ...(conversation && !predicate ? { subject: conversation } : {}),
        limit: 200,
      })
      .then((page) => {
        if (active) update(add(page.items.map(toMessage).filter(keep)), { loaded: true });
      })
      .catch((e: unknown) => {
        if (active)
          update((c) => c, { loaded: true, error: e instanceof Error ? e.message : String(e) });
      });
    const stop = recordsClient.subscribe(
      { type: RecordTypes.messageEnvelope.type, private: true },
      (item) => {
        const message = toMessage(item);
        if (keep(message)) update(add([message]));
      },
    );
    return () => {
      active = false;
      stop();
    };
  }, [identity, status, conversation, predicate, scope]);

  // Expired messages leave the screen by themselves.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const current = state.scope === scope ? state : { messages: [], loaded: false, error: null };
  const alive = useMemo(
    () => current.messages.filter((m) => !m.expiresAt || Date.parse(m.expiresAt) > now),
    [current.messages, now],
  );
  return { messages: alive, loaded: current.loaded, error: current.error };
}

// ------------------------------------------------------------------ conversations

export interface ConversationSummary {
  id: string;
  kind: 'direct' | 'group';
  /** The others, without me, institutions and agents. */
  participants: string[];
  groupTitle?: string;
  about?: MessageAbout;
  medved: boolean;
  last: Message;
  count: number;
}

const isPerson = (id: string) =>
  id.startsWith('did:demo:') && !/^did:demo:(org|agent|instance):/.test(id);

/** Participants of a conversation as the messages show them: authors and audiences, without me. */
export function participantsOf(messages: Message[], me: string | null): string[] {
  const all = new Set<string>();
  for (const message of messages) {
    all.add(message.author);
    for (const id of message.audience) all.add(id);
  }
  return [...all].filter((id) => isPerson(id) && id !== me);
}

export function summarize(messages: Message[], me: string | null): ConversationSummary[] {
  const groups = new Map<string, Message[]>();
  for (const message of messages) {
    // Cases have their own place under "Úřad".
    if (message.conversation.startsWith('case')) continue;
    groups.set(message.conversation, [...(groups.get(message.conversation) ?? []), message]);
  }
  return [...groups.entries()]
    .map(([id, list]) => {
      const sorted = [...list].sort(byTime);
      const first = sorted.find((m) => m.payload.t !== 'system');
      const p = first?.payload;
      return {
        id,
        kind: id.startsWith('g-') ? ('group' as const) : ('direct' as const),
        participants: participantsOf(sorted, me),
        groupTitle: p && p.t !== 'system' ? p.groupTitle : undefined,
        about: p && p.t !== 'system' ? p.about : undefined,
        medved: sorted.some((m) => m.payload.t === 'system' && m.payload.kind === 'medved-invited'),
        last: sorted[sorted.length - 1] as Message,
        count: sorted.length,
      };
    })
    .sort((a, b) => b.last.receivedAt.localeCompare(a.last.receivedAt));
}

// ------------------------------------------------------------------ names

const institutionNames = new Map<string, string>();

/** Names of institutions (for "Petr, Odbor dopravy"). Looked up once and kept. */
export function useInstitutionNames(ids: readonly (string | null | undefined)[]) {
  const [, bump] = useState(0);
  const wanted = [...new Set(ids.filter((id): id is string => !!id))];
  const key = wanted.join(',');
  useEffect(() => {
    let active = true;
    const missing = wanted.filter((id) => !institutionNames.has(id));
    if (!missing.length) return;
    void Promise.all(
      missing.map((id) =>
        fetch(`/api/identity/institutions/${encodeURIComponent(id)}`, {
          credentials: 'same-origin',
        })
          .then((res) => (res.ok ? (res.json() as Promise<{ name: string }>) : null))
          .then((found) => institutionNames.set(id, found?.name ?? 'instituce'))
          .catch(() => undefined),
      ),
    ).then(() => active && bump((n) => n + 1));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return useCallback(
    (id: string | null | undefined) => (id ? institutionNames.get(id) : undefined),
    [],
  );
}

/** Nicknames of people, filled in as they are loaded. */
export function usePeople(ids: readonly string[]) {
  const names = useNicknames(ids);
  return useCallback((id: string) => nameOf(names, id), [names]);
}

/** "Petr, Odbor dopravy" for a message written for an institution, otherwise just the name. */
export function useAuthorLabel(
  messages: readonly { author: string; actingFor: string | null }[],
  extraPeople: readonly string[] = [],
) {
  const people = useMemo(
    () => [...new Set([...messages.map((m) => m.author), ...extraPeople])],
    [messages, extraPeople],
  );
  const name = usePeople(people);
  const institution = useInstitutionNames(messages.map((m) => m.actingFor));
  return useCallback(
    (message: { author: string; actingFor: string | null }) => {
      const who = name(message.author);
      const org = institution(message.actingFor);
      return org ? `${who}, ${org}` : who;
    },
    [name, institution],
  );
}

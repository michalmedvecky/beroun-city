/**
 * Small pieces shared by the three features of package 10 (clubs, calendar,
 * badges): reading records live, institutions, tabs. Screens that appear in
 * several places come from the identity feature (QR code, camera, paste).
 */
import {
  createSignedCode,
  type QueryResult,
  type RecordItem,
  type RecordQuery,
} from '@beroun/records';
import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router';
import { recordsClient } from '../../records/client';
import { identityStore } from '../../identity/store';
import { useIdentity } from '../../identity/useIdentity';
import type { InstitutionDetail, InstitutionSummary } from '../../identity/api';
import { cx } from '@beroun/ui';
import styles from './community.module.css';

export { styles };
export {
  Back,
  CodeInput,
  ErrorLine,
  QrCode,
  ShownCode,
  WithXRay,
  useAction,
} from '../identity/components';

type Listener = (item: RecordItem) => void;
const listeners = new Set<Listener>();
let stream: { identity: string; stop: () => void } | null = null;

/**
 * One live stream for the whole page, shared by every list. A browser keeps only
 * a handful of connections to one server, so each list must not open its own.
 * The stream carries what the current identity may read, private records included.
 */
export function subscribeRecords(identity: string, listener: Listener): () => void {
  listeners.add(listener);
  if (stream && stream.identity !== identity) {
    stream.stop();
    stream = null;
  }
  if (!stream) {
    stream = {
      identity,
      stop: recordsClient.subscribe({ private: true } as never, (item) =>
        listeners.forEach((l) => l(item)),
      ),
    };
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && stream) {
      stream.stop();
      stream = null;
    }
  };
}

/**
 * Records that match a query, read again whenever something of the watched
 * types arrives over the live stream (private records too, for what the
 * current identity may see).
 */
export function useRecordList(
  query: RecordQuery | null,
  options: { watch?: string[]; pages?: number } = {},
) {
  const { identity } = useIdentity();
  const [items, setItems] = useState<RecordItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const key = JSON.stringify([query, options.pages ?? 1, identity]);
  const watch = (options.watch ?? []).join(',');

  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    if (!query) return;
    let active = true;
    (async () => {
      const all: RecordItem[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < (options.pages ?? 1); page++) {
        const result: QueryResult = await recordsClient.query({ ...query, cursor });
        all.push(...result.items);
        if (!result.cursor) break;
        cursor = result.cursor;
      }
      if (active) {
        setItems(all);
        setLoaded(true);
        setError(null);
      }
    })().catch((e: unknown) => active && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick]);

  useEffect(() => {
    if (!watch || !identity) return;
    const types = new Set(watch.split(','));
    const stop = subscribeRecords(identity, (item) => {
      if (!types.has(item.record.$type)) return;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(reload, 200);
    });
    return () => {
      window.clearTimeout(timer.current);
      stop();
    };
  }, [watch, identity, reload]);

  return { items, loaded, error, reload };
}

/** Institutions of one instance, from the identity part of the server. */
export function useInstitutions(instance: string): InstitutionSummary[] {
  const [list, setList] = useState<InstitutionSummary[]>([]);
  useEffect(() => {
    let active = true;
    void fetch(`/api/identity/institutions?instance=${encodeURIComponent(instance)}`, {
      credentials: 'same-origin',
    })
      .then((res) =>
        res.ok ? (res.json() as Promise<{ institutions: InstitutionSummary[] }>) : null,
      )
      .then((json) => active && json && setList(json.institutions))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [instance]);
  return list;
}

export function useInstitution(id: string, refreshKey?: unknown): InstitutionDetail | null {
  const [detail, setDetail] = useState<InstitutionDetail | null>(null);
  useEffect(() => {
    let active = true;
    void fetch(`/api/identity/institutions/${encodeURIComponent(id)}`, {
      credentials: 'same-origin',
    })
      .then((res) => (res.ok ? (res.json() as Promise<InstitutionDetail>) : null))
      .then((next) => active && next && setDetail(next))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [id, refreshKey]);
  return detail;
}

/** Institutions where I may act: admin or member. */
export function useMyInstitutions(): { institution: string; role: string; title?: string }[] {
  const { info } = useIdentity();
  return (info?.memberships ?? []).filter((m) => m.role === 'admin' || m.role === 'member');
}

export function Tabs({ items }: { items: { to: string; label: string; end?: boolean }[] }) {
  return (
    <nav aria-label="Oddíly">
      <ul className={styles.tabs}>
        {items.map((item) => (
          <li key={item.to}>
            <NavLink to={item.to} end={item.end} className={cx(styles.tab)}>
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const dateFormat = new Intl.DateTimeFormat('cs-CZ', {
  weekday: 'short',
  day: 'numeric',
  month: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Prague',
});

export function formatWhen(iso: string): string {
  return dateFormat.format(new Date(iso));
}

/** Value for `<input type="datetime-local">` in local time. */
export function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromLocalInput(value: string): string {
  return new Date(value).toISOString();
}

export function bodyOf<T>(item: RecordItem): T {
  return item.record.body as T;
}

/** `Authorization: Signed <code>` for calls to the feature routes of the server. */
export async function sessionAuth(): Promise<string> {
  const who = await identityStore.current();
  const token = await createSignedCode('session', { identity: who.identity }, who.signer, {
    ttlSeconds: 300,
  });
  return `Signed ${token}`;
}

/** GET of a JSON route that needs the identity. */
export async function authedGet<T>(path: string): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: { Authorization: await sessionAuth() },
  });
  const json = (await res.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!res.ok) throw new Error(json?.message ?? `Server odpověděl ${res.status}.`);
  return json as T;
}

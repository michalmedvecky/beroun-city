/**
 * Live lists that share one event stream.
 *
 * A phone may keep only about six connections to one server open. Every
 * `useLiveRecords` opens its own stream, so a screen with a handful of lists
 * would starve the page of connections. The lists of package 08 therefore share
 * one public stream (and one private stream) per instance and sort by type here.
 */
import type { QueryResult, RecordItem, RecordQuery } from '@beroun/records';
import { useEffect, useState } from 'react';
import { recordsClient } from '../../records/client';

type Listener = (item: RecordItem) => void;

const RETRACTION = 'city.beroun.record.retraction';

interface Shared {
  listeners: Set<Listener>;
  stop: (() => void) | null;
}

const streams = new Map<string, Shared>();

/** Listens to every new record of the instance; the stream opens with the first listener. */
export function listenShared(instance: string, isPrivate: boolean, listener: Listener): () => void {
  const key = `${instance}|${isPrivate}`;
  let shared = streams.get(key);
  if (!shared) {
    shared = { listeners: new Set(), stop: null };
    streams.set(key, shared);
  }
  const entry = shared;
  entry.listeners.add(listener);
  entry.stop ??= recordsClient.subscribe({ instance, private: isPrivate }, (item) => {
    for (const l of entry.listeners) l(item);
  });
  return () => {
    entry.listeners.delete(listener);
    if (entry.listeners.size === 0) {
      entry.stop?.();
      entry.stop = null;
      streams.delete(key);
    }
  };
}

function merge(incoming: RecordItem[], current: RecordItem[], limit: number): RecordItem[] {
  const seen = new Set(current.map((i) => i.hash));
  const fresh = incoming.filter((i) => !seen.has(i.hash));
  if (fresh.length === 0) return current;
  return [...fresh, ...current]
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
    .slice(0, limit);
}

/** Records of one type in one instance, newest first, with new ones arriving live. */
export function useSharedRecords(
  type: string,
  instance: string,
  limit = 200,
  query: Partial<RecordQuery> = {},
): { items: RecordItem[]; error: string | null } {
  const scope = `${type}|${instance}|${JSON.stringify(query)}`;
  const [state, setState] = useState<{ scope: string; items: RecordItem[]; error: string | null }>({
    scope: '',
    items: [],
    error: null,
  });

  useEffect(() => {
    let active = true;
    const update = (items: RecordItem[], error: string | null = null) =>
      setState((current) => {
        const base = current.scope === scope ? current.items : [];
        return { scope, items: merge(items, base, limit), error };
      });
    recordsClient
      .query({ type, instance, limit, ...query })
      .then((page: QueryResult) => active && update(page.items))
      .catch((e: unknown) => active && update([], e instanceof Error ? e.message : String(e)));
    const stop = listenShared(instance, false, (item) => {
      if (item.record.$type === type) update([item]);
      // A retracted record disappears at once (e.g. an alert called off, package 14).
      if (item.record.$type === RETRACTION) {
        const subject = (item.record.body as { subject?: string }).subject;
        setState((current) =>
          current.scope === scope && current.items.some((i) => i.hash === subject)
            ? { ...current, items: current.items.filter((i) => i.hash !== subject) }
            : current,
        );
      }
    });
    return () => {
      active = false;
      stop();
    };
    // `query` is part of `scope`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, limit]);

  return state.scope === scope
    ? { items: state.items, error: state.error }
    : { items: [], error: null };
}

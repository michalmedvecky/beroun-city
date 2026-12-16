/**
 * Reading the market from the server: live lists of records, public counts of
 * exchanges and who someone is (tier, time on the platform).
 *
 * Nothing here sends a position. Offers are read for whole instances and the
 * phone sorts them by distance.
 */
import { RecordTypes, type IdentityInfo, type RecordItem } from '@beroun/records';
import { useXRayReport } from '@beroun/ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useIdentity } from '../../identity/useIdentity';
import { recordsClient } from '../../records/client';
import { INSTANCES } from '../../demo/instances';
import { currentOffers, type OfferView } from './domain';

export const MARKET_INSTANCES = INSTANCES.map((i) => i.id);

const MARKET_TYPES = [
  RecordTypes.offer.type,
  RecordTypes.retraction.type,
  RecordTypes.reservation.type,
  RecordTypes.permit.type,
  RecordTypes.usage.type,
  RecordTypes.exchange.type,
];

interface Hub {
  count: number;
  stop: () => void;
  listeners: Set<(item: RecordItem) => void>;
}
const hubs = new Map<string, Hub>();

/**
 * One live stream for the whole market per identity, shared by every list on
 * the screen. Browsers allow only a few connections to one host over HTTP/1.1,
 * and every live stream keeps one open, so each list must not open its own.
 */
function hubSubscribe(scope: string | null, listener: (item: RecordItem) => void): () => void {
  const id = scope ?? 'public';
  let hub = hubs.get(id);
  if (!hub) {
    const listeners = new Set<(item: RecordItem) => void>();
    const stop = recordsClient.subscribe(
      { type: MARKET_TYPES, instance: MARKET_INSTANCES, private: scope !== null },
      (item) => listeners.forEach((l) => l(item)),
    );
    hub = { count: 0, stop, listeners };
    hubs.set(id, hub);
  }
  const mine = hub;
  mine.count += 1;
  mine.listeners.add(listener);
  return () => {
    mine.listeners.delete(listener);
    mine.count -= 1;
    if (mine.count === 0) {
      mine.stop();
      if (hubs.get(id) === mine) hubs.delete(id);
    }
  };
}

function mergeItems(incoming: RecordItem[], current: RecordItem[]): RecordItem[] {
  const seen = new Set(current.map((i) => i.hash));
  const fresh = incoming.filter((i) => !seen.has(i.hash));
  const all = [...fresh, ...current];
  all.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  return all.slice(0, 300);
}

function notExpired(item: RecordItem, now = Date.now()): boolean {
  const expires = item.record.expiresAt;
  return !expires || Date.parse(expires) > now;
}

function list(value: string | string[] | undefined): string[] | null {
  if (value === undefined) return null;
  return Array.isArray(value) ? value : value.split(',');
}

export interface LiveList {
  items: RecordItem[];
  loaded: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * A live list of records of one type. `private` also streams non-public records
 * addressed to the current identity. `enabled: false` waits (e.g. no identity yet).
 */
export function useLiveList(options: {
  type: string;
  instance?: string | string[];
  subject?: string;
  author?: string;
  private?: boolean;
  enabled?: boolean;
  /** Changes when the identity changes, so the list is read again. */
  scope?: string | null;
  limit?: number;
}): LiveList {
  const { enabled = true } = options;
  const { identity } = useIdentity();
  const [tick, setTick] = useState(0);
  const key = JSON.stringify({ ...options, identity, tick });
  // State belongs to the query that made it: after the query changes (another
  // identity, another offer) the old items are never shown.
  const [state, setState] = useState<{
    key: string;
    items: RecordItem[];
    loaded: boolean;
    error: string | null;
  }>({ key: '', items: [], loaded: false, error: null });
  const report = useXRayReport();
  const reportRef = useRef(report);
  useEffect(() => {
    reportRef.current = report;
  });

  useEffect(() => {
    if (!enabled) return;
    const o = JSON.parse(key) as typeof options;
    const identity = (JSON.parse(key) as { identity: string | null }).identity;
    let active = true;
    const previous = (prev: typeof state) => (prev.key === key ? prev.items : []);
    recordsClient
      .query({
        type: o.type,
        instance: o.instance,
        subject: o.subject,
        author: o.author,
        limit: o.limit ?? 200,
      })
      .then((page) => {
        if (!active) return;
        setState((prev) => ({
          key,
          items: mergeItems(page.items, previous(prev)),
          loaded: true,
          error: null,
        }));
        const first = page.items[0];
        if (first) {
          reportRef.current({
            action: 'read',
            type: first.record.$type,
            record: { pocet: page.items.length, prvni: first.record },
            signedBy: `klíč zařízení ${first.record.deviceKey.slice(0, 16)}… identity ${first.record.author}`,
          });
        }
      })
      .catch((e: unknown) => {
        if (!active) return;
        setState((prev) => ({
          key,
          items: previous(prev),
          loaded: true,
          error: e instanceof Error ? e.message : String(e),
        }));
      });
    const instances = list(o.instance);
    const stop = hubSubscribe(identity, (item) => {
      if (!active || item.record.$type !== o.type) return;
      if (instances && !instances.includes(item.instance)) return;
      if (o.subject && (item.record.body as { offer?: string }).offer !== o.subject) return;
      setState((prev) => ({
        key,
        items: mergeItems([item], previous(prev)),
        loaded: prev.key === key ? prev.loaded : false,
        error: prev.key === key ? prev.error : null,
      }));
    });
    return () => {
      active = false;
      stop();
    };
  }, [key, enabled]);

  const current =
    state.key === key ? state : { items: [] as RecordItem[], loaded: false, error: null };
  const { items, loaded, error } = current;

  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { items, loaded, error, reload };
}

/** All offers of both instances, live. Offers of businesses are included; filter by `isBusinessOffer`. */
export function useOffers(): {
  offers: OfferView[];
  loaded: boolean;
  error: string | null;
  reload: () => void;
} {
  const retractions = useLiveList({
    type: RecordTypes.retraction.type,
    instance: MARKET_INSTANCES,
  });
  const list = useLiveList({ type: RecordTypes.offer.type, instance: MARKET_INSTANCES });
  const { items, loaded, error, reload } = list;
  const offers = useMemo(() => {
    const gone = new Set(
      retractions.items.map((r) => (r.record.body as { subject: string }).subject),
    );
    return currentOffers(items.filter((i) => notExpired(i) && !gone.has(i.hash)));
  }, [items, retractions.items]);
  return { offers, loaded, error, reload };
}

export interface Trust {
  tier: string;
  /** ISO time of the first key: how long the identity is on the platform. */
  since: string | null;
  exchanges: number;
  thanks: number;
}

const trustCache = new Map<string, { at: number; value: Trust }>();

/** Who someone is: tier in an instance, how long on the platform, number of exchanges. Short cache. */
export async function loadTrust(identity: string, instance: string, fresh = false): Promise<Trust> {
  const hit = trustCache.get(`${identity}|${instance}`);
  if (hit && !fresh && Date.now() - hit.at < 20_000) return hit.value;
  const [info, stats] = await Promise.all([
    recordsClient.identityInfo(identity) as Promise<IdentityInfo>,
    fetch(`/api/market/stats?ids=${encodeURIComponent(identity)}`, { credentials: 'same-origin' })
      .then((r) => r.json() as Promise<{ stats: { exchanges: number; thanks: number }[] }>)
      .catch(() => ({ stats: [] })),
  ]);
  const value: Trust = {
    tier: info.tiers[instance]?.tier ?? 'anonymous',
    since: info.keys[0]?.addedAt ?? null,
    exchanges: stats.stats[0]?.exchanges ?? 0,
    thanks: stats.stats[0]?.thanks ?? 0,
  };
  trustCache.set(`${identity}|${instance}`, { at: Date.now(), value });
  return value;
}

export function useTrust(identity: string | null, instance: string, refreshKey = 0) {
  const [trust, setTrust] = useState<Trust | null>(null);
  useEffect(() => {
    if (!identity) return;
    let active = true;
    loadTrust(identity, instance, refreshKey > 0)
      .then((value) => active && setTrust(value))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [identity, instance, refreshKey]);
  return trust;
}

/** Public counts for many authors at once (the list shows them under every offer). */
export function useExchangeCounts(identities: readonly string[]): Record<string, number> {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const key = [...new Set(identities)].sort().slice(0, 100).join(',');
  useEffect(() => {
    if (!key) return;
    let active = true;
    fetch(`/api/market/stats?ids=${encodeURIComponent(key)}`, { credentials: 'same-origin' })
      .then((r) => r.json() as Promise<{ stats: { identity: string; exchanges: number }[] }>)
      .then((body) => {
        if (active) setCounts(Object.fromEntries(body.stats.map((s) => [s.identity, s.exchanges])));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [key]);
  return counts;
}

export function tenure(since: string | null, now = Date.now()): string {
  if (!since) return 'nový na platformě';
  const days = Math.floor((now - Date.parse(since)) / 86_400_000);
  if (days < 1) return 'na platformě od dneška';
  if (days < 31) return `na platformě ${days} ${days === 1 ? 'den' : days < 5 ? 'dny' : 'dní'}`;
  const months = Math.floor(days / 30);
  if (months < 12)
    return `na platformě ${months} ${months === 1 ? 'měsíc' : months < 5 ? 'měsíce' : 'měsíců'}`;
  const years = Math.floor(months / 12);
  return `na platformě ${years} ${years === 1 ? 'rok' : years < 5 ? 'roky' : 'let'}`;
}

export function exchangeWord(count: number): string {
  if (count === 1) return '1 výměna';
  return count >= 2 && count <= 4 ? `${count} výměny` : `${count} výměn`;
}

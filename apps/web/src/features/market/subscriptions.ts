/**
 * Subscriptions ("dej vědět, když někdo poblíž nabídne…"). They live in this
 * browser and are evaluated here, against the offers the phone already has. No
 * server learns what anybody looks for (docs/05-soukromi.md, oddíl Poloha).
 */
import { distanceMeters, type Point } from '@beroun/records';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { kindInfo, type OfferKind, type OfferView } from './domain';

export interface Subscription {
  id: string;
  /** Empty means all kinds. */
  kinds: OfferKind[];
  /** Words that must all be in the title or text (any case, no diacritics). Empty means any. */
  words: string;
  /** Largest distance in metres. */
  radiusMeters: number;
  createdAt: string;
}

const STORAGE_KEY = 'beroun.market.subscriptions';
const listeners = new Set<() => void>();
let cache: string | null = null;

function raw(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? '[]';
  } catch {
    return cache ?? '[]';
  }
}

export function loadSubscriptions(): Subscription[] {
  try {
    return JSON.parse(raw()) as Subscription[];
  } catch {
    return [];
  }
}

function write(list: Subscription[]): void {
  cache = JSON.stringify(list);
  try {
    localStorage.setItem(STORAGE_KEY, cache);
  } catch {
    // Kept in memory for this session only.
  }
  for (const listener of listeners) listener();
}

export function addSubscription(input: Omit<Subscription, 'id' | 'createdAt'>): Subscription {
  const subscription: Subscription = {
    ...input,
    id: Math.random().toString(36).slice(2, 10),
    createdAt: new Date().toISOString(),
  };
  write([...loadSubscriptions(), subscription]);
  return subscription;
}

export function removeSubscription(id: string): void {
  write(loadSubscriptions().filter((s) => s.id !== id));
}

export function useSubscriptions(): Subscription[] {
  const text = useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, raw);
  try {
    return JSON.parse(text) as Subscription[];
  } catch {
    return [];
  }
}

export function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Does an offer match a subscription for a reader at `reader`? Pure; runs in the phone. */
export function matches(
  subscription: Subscription,
  offer: OfferView,
  reader: Point | null,
): boolean {
  if (subscription.kinds.length && !subscription.kinds.includes(offer.body.kind as OfferKind)) {
    return false;
  }
  const words = fold(subscription.words).split(/\s+/).filter(Boolean);
  if (words.length) {
    const haystack = fold(`${offer.body.title} ${offer.body.text ?? ''}`);
    if (!words.every((word) => haystack.includes(word))) return false;
  }
  if (!reader) return false;
  return distanceMeters(reader, offer.body.area) <= subscription.radiusMeters;
}

export function describeSubscription(subscription: Subscription): string {
  const kinds = subscription.kinds.length
    ? subscription.kinds.map((k) => kindInfo(k).label.toLowerCase()).join(', ')
    : 'cokoli';
  const words = subscription.words.trim() ? ` „${subscription.words.trim()}“` : '';
  const radius =
    subscription.radiusMeters >= 1000
      ? `${(subscription.radiusMeters / 1000).toString().replace('.', ',')} km`
      : `${subscription.radiusMeters} m`;
  return `${kinds}${words}, do ${radius}`;
}

/**
 * Offers that appeared after the subscription was made and match it. Also
 * calls `onNew` once for each match that arrives while the screen is open.
 */
export function useSubscriptionMatches(
  offers: readonly OfferView[],
  reader: Point | null,
  loaded: boolean,
  onNew?: (offer: OfferView, subscription: Subscription) => void,
): { offer: OfferView; subscription: Subscription }[] {
  const subscriptions = useSubscriptions();
  const found = subscriptions.flatMap((subscription) =>
    offers
      .filter(
        (offer) =>
          offer.item.receivedAt >= subscription.createdAt && matches(subscription, offer, reader),
      )
      .map((offer) => ({ offer, subscription })),
  );
  const announced = useRef(new Set<string>());
  const ready = useRef(false);
  const notifyRef = useRef(onNew);
  useEffect(() => {
    notifyRef.current = onNew;
  });

  useEffect(() => {
    if (!loaded) return;
    if (!ready.current) {
      // What was there when the screen opened is not "new".
      ready.current = true;
      for (const { offer, subscription } of found) {
        announced.current.add(`${subscription.id}|${offer.hash}`);
      }
      return;
    }
    for (const { offer, subscription } of found) {
      const key = `${subscription.id}|${offer.hash}`;
      if (announced.current.has(key)) continue;
      announced.current.add(key);
      notifyRef.current?.(offer, subscription);
    }
  });
  return found;
}

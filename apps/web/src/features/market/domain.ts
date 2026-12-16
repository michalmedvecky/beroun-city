/**
 * What the market feature knows about offers: kinds, defaults, small helpers.
 * No React here, so it is easy to test.
 */
import {
  distanceMeters,
  type BodyOf,
  type Point,
  type RecordItem,
  type SignedRecord,
  type TimeRange,
} from '@beroun/records';

export type OfferBody = BodyOf<'offer'>;
export type OfferRecord = SignedRecord<string, OfferBody>;
export type OfferKind = 'lend' | 'give' | 'sell' | 'want' | 'ride' | 'parking' | 'charging';
export type ExactSharing = OfferBody['exactLocationSharing'];

export interface OfferView {
  hash: string;
  item: RecordItem;
  record: OfferRecord;
  body: OfferBody;
  instance: string;
  instanceName: string;
}

export const OFFER_KINDS: readonly {
  kind: OfferKind;
  label: string;
  icon: string;
  /** Short action for the form title, e.g. "Půjčím". */
  verb: string;
  /** Default of "who sees the exact place", by kind. */
  sharing: ExactSharing;
}[] = [
  { kind: 'lend', label: 'Půjčím', icon: '🧰', verb: 'Půjčím', sharing: 'onRequest' },
  { kind: 'give', label: 'Daruju', icon: '🎁', verb: 'Daruju', sharing: 'onRequest' },
  { kind: 'sell', label: 'Prodám', icon: '🏷️', verb: 'Prodám', sharing: 'onRequest' },
  { kind: 'want', label: 'Hledám', icon: '🔎', verb: 'Hledám', sharing: 'onRequest' },
  {
    kind: 'ride',
    label: 'Spolujízda',
    icon: '🚗',
    verb: 'Nabízím spolujízdu',
    sharing: 'onRequest',
  },
  {
    kind: 'parking',
    label: 'Parkování',
    icon: '🅿️',
    verb: 'Nabízím parkování',
    sharing: 'onRequest',
  },
  { kind: 'charging', label: 'Nabíjení', icon: '🔌', verb: 'Nabízím nabíjení', sharing: 'friends' },
];

export function kindInfo(kind: string) {
  return (
    OFFER_KINDS.find((k) => k.kind === kind) ?? {
      kind: kind as OfferKind,
      label: kind,
      icon: '📦',
      verb: kind,
      sharing: 'onRequest' as ExactSharing,
    }
  );
}

export const SHARING_LABELS: Record<ExactSharing, string> = {
  everyone: 'Přesné místo vidí všichni',
  friends: 'Přesné místo ukážu kámošům',
  onRequest: 'Přesné místo řeknu až po domluvě',
};

export const PARKING_OR_CHARGING: readonly string[] = ['parking', 'charging'];

/** Offers of a business are in their own tab (they carry `actingFor`). */
export function isBusinessOffer(record: OfferRecord): boolean {
  return !!record.actingFor;
}

export function toOfferView(item: RecordItem): OfferView {
  const record = item.record as OfferRecord;
  return {
    hash: item.hash,
    item,
    record,
    body: record.body,
    instance: item.instance,
    instanceName: item.instanceName,
  };
}

/**
 * Offers worth showing: newest of a series only (an extension replaces the old
 * record), and none of the same hash twice.
 */
export function currentOffers(items: readonly RecordItem[]): OfferView[] {
  const views = items.map(toOfferView);
  const latestOfSeries = new Map<string, OfferView>();
  for (const view of views) {
    const key = `${view.record.author}|${view.body.series ?? view.hash}`;
    const known = latestOfSeries.get(key);
    if (!known || view.item.receivedAt > known.item.receivedAt) latestOfSeries.set(key, view);
  }
  return views.filter(
    (view) => latestOfSeries.get(`${view.record.author}|${view.body.series ?? view.hash}`) === view,
  );
}

/** The reader's phone computes this. The server never sees `reader`. */
export function distanceTo(reader: Point | null, view: OfferView): number | null {
  return reader ? distanceMeters(reader, view.body.area) : null;
}

export function formatDistance(meters: number | null): string {
  if (meters === null) return 'vzdálenost neznáme';
  // The offer is a 300 m square, so a precise number would lie.
  if (meters < 300) return 'do 300 m';
  if (meters < 1000) return `asi ${Math.round(meters / 100) * 100} m`;
  return `asi ${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

export interface Ranked<T> {
  item: T;
  meters: number | null;
}

/** Nearest first; offers without a known distance go last, newest first. */
export function rankByDistance(
  views: readonly OfferView[],
  reader: Point | null,
): Ranked<OfferView>[] {
  const ranked = views.map((item) => ({ item, meters: distanceTo(reader, item) }));
  ranked.sort((a, b) => {
    if (a.meters !== null && b.meters !== null) return a.meters - b.meters;
    if (a.meters !== null) return -1;
    if (b.meters !== null) return 1;
    return b.item.item.receivedAt.localeCompare(a.item.item.receivedAt);
  });
  return ranked;
}

export function isFriendOffer(body: OfferBody): boolean {
  return body.friendsOnly === true || body.charger?.who === 'friends';
}

/** Offers for friends only are shown to friends and to the author (a filter, not secrecy). */
export function visibleToReader(
  view: OfferView,
  me: string | null,
  friends: readonly string[],
): boolean {
  if (!isFriendOffer(view.body)) return true;
  return view.record.author === me || friends.includes(view.record.author);
}

export function formatRange(range: TimeRange): string {
  const from = new Date(range.from);
  const to = new Date(range.to);
  const day = from.toLocaleDateString('cs-CZ', {
    weekday: 'short',
    day: 'numeric',
    month: 'numeric',
  });
  const time = (d: Date) => d.toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
  const sameDay = from.toDateString() === to.toDateString();
  return sameDay
    ? `${day} ${time(from)}–${time(to)}`
    : `${day} ${time(from)} – ${to.toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric' })} ${time(to)}`;
}

export function formatMoney(minor: number): string {
  return `${(minor / 100).toFixed(2).replace('.', ',')} Kč`;
}

/** Amount in haléře for energy in Wh at a price per kWh in haléře; the server checks the same formula. */
export function chargeAmount(energyWh: number, pricePerKwh: number): number {
  return Math.ceil((energyWh * pricePerKwh) / 1000);
}

export function isActiveNow(range: TimeRange, now = Date.now(), earlyMs = 2 * 60_000): boolean {
  return now >= Date.parse(range.from) - earlyMs && now <= Date.parse(range.to);
}

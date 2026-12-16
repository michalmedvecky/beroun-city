/**
 * The private records around one offer (reservations, permits, usage,
 * exchanges), as the current identity can read them: the author sees what he
 * wrote and what was addressed to him.
 */
import { RecordTypes, type BodyOf, type RecordItem, type SignedRecord } from '@beroun/records';
import { useMemo } from 'react';
import { MARKET_INSTANCES, useLiveList } from './data';

export type Typed<K extends 'reservation' | 'permit' | 'usage' | 'exchange'> = {
  hash: string;
  receivedAt: string;
  author: string;
  body: BodyOf<K>;
  record: SignedRecord<string, BodyOf<K>>;
};

function typed<K extends 'reservation' | 'permit' | 'usage' | 'exchange'>(
  items: RecordItem[],
): Typed<K>[] {
  return items.map((item) => {
    const record = item.record as SignedRecord<string, BodyOf<K>>;
    return {
      hash: item.hash,
      receivedAt: item.receivedAt,
      author: record.author,
      body: record.body,
      record,
    };
  });
}

export interface OfferRecords {
  reservations: Typed<'reservation'>[];
  permits: Typed<'permit'>[];
  usages: Typed<'usage'>[];
  exchanges: Typed<'exchange'>[];
  loaded: boolean;
  reload: () => void;
}

export function useOfferRecords(offer: string | null, identity: string | null): OfferRecords {
  const options = {
    instance: MARKET_INSTANCES,
    subject: offer ?? undefined,
    private: true,
    enabled: !!offer && !!identity,
    scope: identity,
  };
  const reservations = useLiveList({ type: RecordTypes.reservation.type, ...options });
  const permits = useLiveList({ type: RecordTypes.permit.type, ...options });
  const usages = useLiveList({ type: RecordTypes.usage.type, ...options });
  const exchanges = useLiveList({ type: RecordTypes.exchange.type, ...options });
  return useMemo(
    () => ({
      reservations: typed<'reservation'>(reservations.items),
      permits: typed<'permit'>(permits.items),
      usages: typed<'usage'>(usages.items),
      exchanges: typed<'exchange'>(exchanges.items),
      loaded: reservations.loaded && permits.loaded && usages.loaded && exchanges.loaded,
      reload: () => {
        reservations.reload();
        permits.reload();
        usages.reload();
        exchanges.reload();
      },
    }),
    [reservations, permits, usages, exchanges],
  );
}

/** The latest usage record of a permit (the chain is started, ended, paid). */
export function latestUsage(usages: readonly Typed<'usage'>[], permit: string) {
  return usages
    .filter((u) => u.body.permit === permit)
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))[0];
}

/** The permit that answers a reservation: same holder, a window that covers it. */
export function permitFor(permits: readonly Typed<'permit'>[], reservation: Typed<'reservation'>) {
  return permits.find(
    (p) =>
      p.body.holder === reservation.author &&
      Date.parse(p.body.window.from) <= Date.parse(reservation.body.window.from) &&
      Date.parse(p.body.window.to) >= Date.parse(reservation.body.window.to),
  );
}

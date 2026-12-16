/**
 * The owner's phone confirms reservations of a shared charger by the owner's
 * rules: it issues a signed permit. It works while the app is open (the demo
 * has no server that could sign for the owner). The server checks the rules
 * again, so a permit that breaks them is refused there.
 */
import { RecordTypes, type SignedRecord, type BodyOf } from '@beroun/records';
import { useEffect, useRef, useState } from 'react';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import { MARKET_INSTANCES, useLiveList, useOffers } from './data';
import { permitFor, type Typed } from './records';

export interface Refusal {
  reservation: string;
  message: string;
}

export function useAutoPermits() {
  const { identity } = useIdentity();
  const { create } = useRecords();
  const { offers } = useOffers();
  const reservations = useLiveList({
    type: RecordTypes.reservation.type,
    instance: MARKET_INSTANCES,
    private: true,
    enabled: !!identity,
    scope: identity,
  });
  const permits = useLiveList({
    type: RecordTypes.permit.type,
    instance: MARKET_INSTANCES,
    private: true,
    enabled: !!identity,
    scope: identity,
  });
  const tried = useRef(new Set<string>());
  const [refusals, setRefusals] = useState<Refusal[]>([]);

  useEffect(() => {
    if (!identity || !reservations.loaded || !permits.loaded) return;
    const mineOffers = new Map(
      offers.filter((o) => o.record.author === identity && o.body.charger).map((o) => [o.hash, o]),
    );
    const allPermits = permits.items.map(
      (i) =>
        ({
          body: (i.record as SignedRecord<string, BodyOf<'permit'>>).body,
          hash: i.hash,
        }) as unknown as Typed<'permit'>,
    );
    for (const item of reservations.items) {
      const record = item.record as SignedRecord<string, BodyOf<'reservation'>>;
      const offer = mineOffers.get(record.body.offer);
      if (!offer || record.author === identity || tried.current.has(item.hash)) continue;
      const reservation = {
        hash: item.hash,
        author: record.author,
        body: record.body,
      } as unknown as Typed<'reservation'>;
      if (permitFor(allPermits, reservation)) continue;
      tried.current.add(item.hash);
      void create(
        'permit',
        {
          offer: record.body.offer,
          holder: record.author,
          window: record.body.window,
          ...(offer.body.conditions ? { rules: offer.body.conditions } : {}),
        },
        { instance: offer.instance, visibility: 'private', audience: [record.author] },
      )
        .then(() => permits.reload())
        .catch((error: unknown) => {
          setRefusals((current) => [
            ...current,
            {
              reservation: item.hash,
              message: error instanceof Error ? error.message : 'Povolenku se nepodařilo vydat.',
            },
          ]);
        });
    }
  }, [identity, offers, reservations, permits, create]);

  return { refusals };
}

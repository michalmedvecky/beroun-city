import { RecordTypes, type BodyOf, type SignedRecord } from '@beroun/records';
import { Card } from '@beroun/ui';
import { Link } from 'react-router';
import { useIdentity } from '../../identity/useIdentity';
import { MARKET_INSTANCES, useLiveList, useOffers } from './data';
import { formatMoney, formatRange, kindInfo } from './domain';
import { Tabs } from './Home';
import styles from './market.module.css';
import { PaymentAccount } from './OwnerPanel';
import { TrustLine } from './ui';
import { AppHead } from '../../visual/AppHead';

function typed<T>(items: { hash: string; record: unknown }[]) {
  return items.map((i) => ({
    hash: i.hash,
    author: (i.record as SignedRecord).author,
    body: (i.record as SignedRecord<string, T>).body,
  }));
}

export default function Mine({
  refusals,
}: {
  refusals: { reservation: string; message: string }[];
}) {
  const { identity, instance } = useIdentity();
  const { offers } = useOffers();
  const options = {
    instance: MARKET_INSTANCES,
    private: true,
    enabled: !!identity,
    scope: identity,
  };
  const reservations = useLiveList({ type: RecordTypes.reservation.type, ...options });
  const permits = useLiveList({ type: RecordTypes.permit.type, ...options });
  const usages = useLiveList({ type: RecordTypes.usage.type, ...options });

  const mine = offers.filter((o) => o.record.author === identity);
  const titleOf = (hash: string) => offers.find((o) => o.hash === hash)?.body.title ?? 'nabídka';
  const incoming = typed<BodyOf<'reservation'>>(reservations.items).filter(
    (r) =>
      r.author !== identity &&
      mine.some((o) => o.hash === r.body.offer) &&
      !permits.items.some((p) => {
        const body = (p.record as SignedRecord<string, BodyOf<'permit'>>).body;
        return (
          body.holder === r.author &&
          body.offer === r.body.offer &&
          body.window.from === r.body.window.from
        );
      }),
  );
  const myPermits = typed<BodyOf<'permit'>>(permits.items).filter(
    (p) => p.body.holder === identity,
  );
  const usageList = typed<BodyOf<'usage'>>(usages.items);
  const toPay = usageList.filter((u) => {
    if (u.author !== identity || u.body.status !== 'ended') return false;
    return !usageList.some((x) => x.body.permit === u.body.permit && x.body.status === 'paid');
  });

  return (
    <div className={styles.stack}>
      <AppHead motif="houses">Sousedé</AppHead>
      <Tabs />
      {identity ? (
        <Card title="Tvoje tvář pro ostatní">
          <TrustLine identity={identity} instance={instance} />
          <p className={styles.meta}>Tohle vidí druhá strana, když se s tebou chce domluvit.</p>
        </Card>
      ) : null}

      <Card title="Moje nabídky">
        {mine.length ? (
          <ul className={styles.list} data-testid="my-offers">
            {mine.map((o) => (
              <li key={o.hash}>
                <Link to={`/app/sousede/nabidka/${o.hash}`} className={styles.item}>
                  <span>
                    {kindInfo(o.body.kind).icon} {o.body.title}
                  </span>
                  <span className={styles.meta}>
                    do{' '}
                    {o.record.expiresAt
                      ? new Date(o.record.expiresAt).toLocaleDateString('cs-CZ')
                      : 'bez konce'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.meta}>Zatím nic nenabízíš.</p>
        )}
        <Link to="/app/sousede/nova">Přidat nabídku</Link>
      </Card>

      {incoming.length || toPay.length || refusals.length ? (
        <Card title="Čeká na tebe">
          <ul className={styles.list}>
            {incoming.map((r) => (
              <li key={r.hash}>
                <Link to={`/app/sousede/nabidka/${r.body.offer}`} className={styles.item}>
                  <span>Rezervace: {titleOf(r.body.offer)}</span>
                  <span className={styles.meta}>{formatRange(r.body.window)}</span>
                </Link>
              </li>
            ))}
            {toPay.map((u) => (
              <li key={u.hash}>
                <Link to={`/app/sousede/nabidka/${u.body.offer}`} className={styles.item}>
                  <span>Potvrdit platbu: {titleOf(u.body.offer)}</span>
                  <span className={styles.meta}>{formatMoney(u.body.amount ?? 0)}</span>
                </Link>
              </li>
            ))}
            {refusals.map((r) => (
              <li key={r.reservation} className={styles.error}>
                Povolenku se nepodařilo vydat: {r.message}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card title="Moje povolenky">
        {myPermits.length ? (
          <ul className={styles.list}>
            {myPermits.map((p) => (
              <li key={p.hash}>
                <Link to={`/app/sousede/nabidka/${p.body.offer}`} className={styles.item}>
                  <span>{titleOf(p.body.offer)}</span>
                  <span className={styles.meta}>{formatRange(p.body.window)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.meta}>Žádnou povolenku zatím nemáš.</p>
        )}
      </Card>

      <Card title="QR platba">
        <PaymentAccount />
      </Card>
      <Link to="/app/sousede/karta">Moje karta pro podniky</Link>
    </div>
  );
}

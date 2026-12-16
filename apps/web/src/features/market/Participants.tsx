/**
 * The people around one offer, seen by its owner: who reserved, who holds a
 * permit, who confirmed an exchange. Per person: write, QR payment, exact
 * place, permit, confirm the exchange.
 */
import { Button, useToast } from '@beroun/ui';
import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { useRecords } from '../../records/useRecords';
import {
  getConversationBridge,
  type ConversationCard,
  type ConversationSubject,
} from './conversation';
import type { OfferView } from './domain';
import { formatRange } from './domain';
import { loadExact } from './exact';
import { loadAccount, makePaymentCode } from './payment';
import { permitFor, type OfferRecords } from './records';
import styles from './market.module.css';
import { ErrorLine, TrustLine, useBusy, useName } from './ui';

export function participantsOf(records: OfferRecords, me: string): string[] {
  const ids = new Set<string>();
  for (const r of records.reservations) if (r.author !== me) ids.add(r.author);
  for (const p of records.permits) if (p.body.holder !== me) ids.add(p.body.holder);
  for (const e of records.exchanges) {
    if (e.author !== me) ids.add(e.author);
    if (e.body.counterpart !== me) ids.add(e.body.counterpart);
  }
  return [...ids];
}

export function ParticipantRow({
  offer,
  who,
  records,
  me,
  onChanged,
  trustKey,
}: {
  offer: OfferView;
  who: string;
  records: OfferRecords;
  me: string;
  onChanged: () => void;
  trustKey: number;
}) {
  const toast = useToast();
  const navigate = useNavigate();
  const { create } = useRecords();
  const { busy, error, run } = useBusy();
  const name = useName(who);
  const bridge = getConversationBridge();
  const subject: ConversationSubject = {
    offer: offer.hash,
    offerTitle: offer.body.title,
    counterpart: who,
    counterpartName: name,
    instance: offer.instance,
  };
  const context = { navigate };

  const theirs = records.exchanges.filter((e) => e.author === who && e.body.counterpart === me);
  const mine = records.exchanges.filter((e) => e.author === me && e.body.counterpart === who);
  const reservations = useMemo(
    () => records.reservations.filter((r) => r.author === who),
    [records.reservations, who],
  );
  const pending = reservations.filter((r) => !permitFor(records.permits, r));
  const exact = loadExact(offer.hash);

  async function card(next: ConversationCard) {
    await bridge.insertCard(subject, next, context);
  }

  async function sendPayment() {
    await card({
      type: 'payment',
      spd: makePaymentCode({
        iban: loadAccount(),
        message: `${offer.body.title} (demo)`,
      }),
      note: 'Platba mimo platformu. Kód jen říká, kam a kolik.',
    });
  }

  async function confirmExchange() {
    await run(async () => {
      await create(
        'exchange',
        { offer: offer.hash, counterpart: who },
        { instance: offer.instance, visibility: 'private', audience: [who] },
      );
      toast.show('Potvrzeno. Až potvrdí i druhá strana, přibude výměna.');
      onChanged();
    });
  }

  async function thank() {
    await run(async () => {
      await create(
        'exchange',
        { offer: offer.hash, counterpart: who, thanks: true },
        { instance: offer.instance, visibility: 'private', audience: [who] },
      );
      toast.show('Díky odesláno.');
      onChanged();
    });
  }

  async function issuePermit(reservation: (typeof pending)[number]) {
    await run(async () => {
      await create(
        'permit',
        {
          offer: offer.hash,
          holder: who,
          window: reservation.body.window,
          ...(offer.body.conditions ? { rules: offer.body.conditions } : {}),
        },
        { instance: offer.instance, visibility: 'private', audience: [who] },
      );
      onChanged();
    });
  }

  const bothConfirmed = theirs.length > 0 && mine.length > 0;
  const iThanked = mine.some((e) => e.body.thanks);

  return (
    <li className={styles.item} data-testid="participant" data-who={who}>
      <div className={styles.stack} style={{ width: '100%' }}>
        <TrustLine identity={who} instance={offer.instance} refreshKey={trustKey} />
        {pending.map((r) => (
          <div key={r.hash} className={styles.between}>
            <span className={styles.meta}>Chce: {formatRange(r.body.window)}</span>
            <Button size="sm" variant="accent" disabled={busy} onClick={() => void issuePermit(r)}>
              Potvrdit a vydat povolenku
            </Button>
          </div>
        ))}
        <div className={styles.row}>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void bridge.openConversationAbout(subject, context)}
          >
            Napsat
          </Button>
          <Button size="sm" variant="outline" onClick={() => void sendPayment()}>
            Vložit QR platbu
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!exact}
            onClick={() =>
              exact &&
              void card({
                type: 'exactLocation',
                point: exact,
                label: `Přesné místo: ${offer.body.title}`,
              })
            }
          >
            Poslat přesné místo
          </Button>
        </div>
        {bothConfirmed ? (
          <div className={styles.between}>
            <span className={styles.ok}>Proběhlo, potvrzeno oběma.</span>
            {!iThanked ? (
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => void thank()}>
                Poslat díky
              </Button>
            ) : null}
          </div>
        ) : mine.length ? (
          <span className={styles.meta}>Čekáš, až to potvrdí druhá strana.</span>
        ) : (
          <Button
            size="sm"
            variant="accent"
            disabled={busy}
            onClick={() => void confirmExchange()}
            data-testid="confirm-exchange"
          >
            {theirs.length
              ? 'Potvrdit: proběhlo (druhá strana už potvrdila)'
              : 'Potvrdit: proběhlo'}
          </Button>
        )}
        <ErrorLine error={error} />
      </div>
    </li>
  );
}

/**
 * Stand-in for the conversation of package 07 (zprávy a úřad). It shows who is
 * on the other side (tier, time on the platform, exchanges), and the cards that
 * were put into the conversation on this device. It sends and receives nothing.
 */
import { Card } from '@beroun/ui';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { recordsClient } from '../../records/client';
import { readStubCards } from './conversation';
import { toOfferView, type OfferView } from './domain';
import { formatPoint } from './exact';
import styles from './market.module.css';
import { Back, Notice, Qr, TrustLine, useName } from './ui';
import { AppHead } from '../../visual/AppHead';

export default function StubConversation() {
  const { offer = '', who = '' } = useParams();
  const counterpart = decodeURIComponent(who);
  const [view, setView] = useState<OfferView | null>(null);
  const name = useName(counterpart);
  useEffect(() => {
    let active = true;
    recordsClient
      .get(offer)
      .then((r) => active && 'record' in r && setView(toOfferView(r)))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [offer]);
  const cards = readStubCards(offer, counterpart);

  return (
    <div className={styles.stack}>
      <Back to={`/app/sousede/nabidka/${offer}`} children="Zpátky na nabídku" />
      <AppHead motif="houses" lead={<>O nabídce „{view?.body.title ?? '…'}“.</>}>
        Zpráva: {name}
      </AppHead>
      <Card title="S kým si píšeš">
        <TrustLine identity={counterpart} instance={view?.instance ?? 'beroun'} />
      </Card>
      <Notice>
        Tohle je zástupka. Konverzace s výměnou zpráv patří balíku Zprávy a úřad a ještě není
        napojená. Nic se tady neodesílá, vložené karty zůstávají jen v tomhle telefonu.
      </Notice>
      <ul className={styles.list} data-testid="stub-cards">
        {cards.map((entry, i) => (
          <li key={i} className={styles.item}>
            {entry.card.type === 'payment' ? (
              <div className={styles.stack} style={{ width: '100%' }}>
                <strong>QR platba</strong>
                <Qr text={entry.card.spd} label="QR platba" testId="stub-payment-qr" />
                <span className={styles.mono}>{entry.card.spd}</span>
                <span className={styles.meta}>{entry.card.note}</span>
              </div>
            ) : (
              <div className={styles.stack}>
                <strong>{entry.card.label}</strong>
                <span data-testid="stub-location">{formatPoint(entry.card.point)}</span>
              </div>
            )}
          </li>
        ))}
        {!cards.length ? <li className={styles.meta}>Zatím tu nejsou žádné karty.</li> : null}
      </ul>
    </div>
  );
}

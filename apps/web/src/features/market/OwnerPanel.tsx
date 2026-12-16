import type { RecordItem } from '@beroun/records';
import { Button, Card, Field, useToast } from '@beroun/ui';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useRecords } from '../../records/useRecords';
import { QrCode } from '../identity/components';
import { MARKET_CODE_KINDS, PARKING_CODE_SECONDS, makeMarketCode, parkingCodeUrl } from './codes';
import { formatMoney, formatRange, type OfferView } from './domain';
import { loadExact, saveExact } from './exact';
import styles from './market.module.css';
import { loadAccount, saveAccount, isIban } from './payment';
import { ParticipantRow, participantsOf } from './Participants';
import { latestUsage, type OfferRecords } from './records';
import { ErrorLine, useBusy } from './ui';

/** The sign for a parking space: a signed code, printed and stuck on the post. */
function ParkingSign({ offer, me }: { offer: OfferView; me: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    makeMarketCode(
      MARKET_CODE_KINDS.parking,
      { owner: me, series: offer.body.series ?? offer.hash, title: offer.body.title },
      PARKING_CODE_SECONDS,
    )
      .then((code) => active && setUrl(parkingCodeUrl(code)))
      .catch(
        (e: unknown) => active && setProblem(e instanceof Error ? e.message : 'Kód se nepovedl.'),
      );
    return () => {
      active = false;
    };
  }, [me, offer.hash, offer.body.series, offer.body.title]);
  return (
    <Card title="Kód na stání">
      <div className={styles.stack}>
        <p className={styles.meta}>
          Vytiskni a nalep na stání. Kdo kód naskenuje v aplikaci, otevře tuhle nabídku. Cizí
          nálepku aplikace odmítne, protože ji nepodepsal tvůj klíč.
        </p>
        <ErrorLine error={problem} />
        {url ? (
          <div className={styles.sign} data-testid="parking-sign">
            <strong>{offer.body.title}</strong>
            <QrCode text={url} label="QR kód na stání" />
            <span className={styles.meta}>Neoficiální demo. Naskenuj v aplikaci Sousedé.</span>
            <label className={`${styles.label} ${styles.noPrint}`}>
              Kód jako text
              <textarea
                className={styles.textarea}
                readOnly
                value={url}
                data-testid="parking-code-text"
                onFocus={(e) => e.currentTarget.select()}
              />
            </label>
          </div>
        ) : null}
        <Button variant="outline" onClick={() => window.print()}>
          Vytisknout
        </Button>
      </div>
    </Card>
  );
}

export function PaymentAccount() {
  const [iban, setIban] = useState(loadAccount);
  const valid = isIban(iban);
  return (
    <div className={styles.stack}>
      <Field
        label="Účet pro QR platbu (IBAN)"
        value={iban}
        onChange={(e) => {
          setIban(e.target.value);
          if (isIban(e.target.value)) saveAccount(e.target.value);
        }}
        error={valid ? undefined : 'Tohle není platný IBAN.'}
        hint="Zůstává jen v tomhle telefonu. Předvyplněný je ukázkový účet, ne tvůj. Peníze platforma nikdy neposílá."
        data-testid="iban-input"
      />
    </div>
  );
}

export function OwnerPanel({
  offer,
  item,
  records,
  me,
  onChanged,
  trustKey,
}: {
  offer: OfferView;
  item: RecordItem;
  records: OfferRecords;
  me: string;
  onChanged: () => void;
  trustKey: number;
}) {
  const { create } = useRecords();
  const navigate = useNavigate();
  const toast = useToast();
  const { busy, error, run } = useBusy();
  const people = participantsOf(records, me);
  const paid = (permit: string) => latestUsage(records.usages, permit);
  const unpaid = records.usages
    .filter((u) => u.body.status === 'ended')
    .filter((u) => latestUsage(records.usages, u.body.permit)?.hash === u.hash);

  async function extend() {
    await run(async () => {
      const renewed = await create(
        'offer',
        { ...offer.body, series: offer.body.series ?? offer.hash },
        { instance: offer.instance },
      );
      const exact = loadExact(offer.hash);
      if (exact) saveExact(renewed.hash, exact);
      await create('retraction', { subject: offer.hash }, { instance: offer.instance });
      toast.show('Prodlouženo o 30 dní.');
      navigate(`/app/sousede/nabidka/${renewed.hash}`, { replace: true });
    });
  }

  async function withdraw() {
    await run(async () => {
      await create('retraction', { subject: item.hash }, { instance: offer.instance });
      toast.show('Nabídka je stažená.');
      navigate('/app/sousede/moje');
    });
  }

  async function markPaid(usage: (typeof unpaid)[number]) {
    await run(async () => {
      await create(
        'usage',
        {
          ...usage.body,
          status: 'paid',
        },
        { instance: offer.instance, visibility: 'private', audience: [usage.body.holder] },
      );
      toast.show('Platba potvrzená. Řidič může rezervovat dál.');
      onChanged();
    });
  }

  return (
    <>
      <Card title="Moje nabídka">
        <div className={styles.stack}>
          <div className={styles.row}>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void extend()}
              data-testid="extend"
            >
              Prodloužit o 30 dní
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void withdraw()}
              data-testid="withdraw"
            >
              Stáhnout
            </Button>
            {offer.body.charger ? (
              <Link to={`/app/sousede/nabijecka/${offer.hash}`} data-testid="open-charger">
                <Button variant="accent" tabIndex={-1}>
                  Otevřít virtuální nabíječku
                </Button>
              </Link>
            ) : null}
          </div>
          <ErrorLine error={error} />
          <PaymentAccount />
        </div>
      </Card>
      {offer.body.kind === 'parking' ? <ParkingSign offer={offer} me={me} /> : null}
      {unpaid.length ? (
        <Card title="Čeká na potvrzení platby">
          <ul className={styles.list}>
            {unpaid.map((u) => (
              <li key={u.hash} className={styles.item} data-testid="unpaid-usage">
                <span className={styles.itemText}>
                  <strong>{formatMoney(u.body.amount ?? 0)}</strong>
                  <span className={styles.meta}>
                    {((u.body.energyWh ?? 0) / 1000).toFixed(2).replace('.', ',')} kWh
                  </span>
                </span>
                <Button
                  size="sm"
                  variant="accent"
                  disabled={busy}
                  onClick={() => void markPaid(u)}
                  data-testid="mark-paid"
                >
                  Platba přišla
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {records.permits.length ? (
        <Card title="Vydané povolenky">
          <ul className={styles.list}>
            {records.permits.map((p) => (
              <li key={p.hash} className={styles.item} data-testid="issued-permit">
                <span>{formatRange(p.body.window)}</span>
                <span className={styles.meta}>
                  {paid(p.hash)?.body.status === 'paid'
                    ? 'zaplaceno'
                    : paid(p.hash)?.body.status === 'ended'
                      ? 'čeká na platbu'
                      : paid(p.hash)?.body.status === 'started'
                        ? 'nabíjí se'
                        : 'čeká na použití'}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      <Card title="Lidé u téhle nabídky">
        {people.length ? (
          <ul className={styles.list} data-testid="participants">
            {people.map((who) => (
              <ParticipantRow
                key={who}
                offer={offer}
                who={who}
                records={records}
                me={me}
                onChanged={onChanged}
                trustKey={trustKey}
              />
            ))}
          </ul>
        ) : (
          <p className={styles.meta}>
            Zatím se nikdo neozval. Jakmile někdo rezervuje nebo potvrdí výměnu, objeví se tady.
          </p>
        )}
      </Card>
    </>
  );
}

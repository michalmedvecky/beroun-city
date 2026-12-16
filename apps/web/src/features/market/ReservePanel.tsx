import { Button, Card, useToast } from '@beroun/ui';
import { useState, type ReactNode } from 'react';
import { useRecords } from '../../records/useRecords';
import { formatMoney, formatRange, type OfferView } from './domain';
import styles from './market.module.css';
import { latestUsage, permitFor, type OfferRecords, type Typed } from './records';
import { ErrorLine, Notice, Qr, useBusy } from './ui';
import { toIsoRange } from './NewOffer';

function localInput(ms: number): string {
  const d = new Date(ms);
  d.setSeconds(0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ReservePanel({
  offer,
  records,
  me,
  gate,
  friendOk,
  onChanged,
}: {
  offer: OfferView;
  records: OfferRecords;
  me: string | null;
  gate: string | null;
  friendOk: boolean;
  onChanged: () => void;
}) {
  const { create } = useRecords();
  const toast = useToast();
  const { busy, error, run } = useBusy();
  const firstWindow = offer.body.windows?.find((w) => Date.parse(w.to) > Date.now());
  const start = Math.max(Date.now(), firstWindow ? Date.parse(firstWindow.from) : Date.now());
  const [from, setFrom] = useState(() => localInput(start));
  const [to, setTo] = useState(() => localInput(start + 3_600_000));
  const [note, setNote] = useState('');
  const mine = records.reservations.filter((r) => r.author === me);
  const charging = offer.body.kind === 'charging';

  const blocked = gate ?? (friendOk ? null : 'Tohle je jen pro kámoše majitele.');

  return (
    <Card title={charging ? 'Rezervovat nabíjení' : 'Rezervovat stání'}>
      <div className={styles.stack}>
        {blocked ? <Notice>{blocked}</Notice> : null}
        {offer.body.windows?.length ? (
          <div className={styles.chips} role="group" aria-label="Časy, které majitel nabízí">
            {offer.body.windows.map((w, i) => (
              <button
                key={i}
                type="button"
                className={styles.chip}
                onClick={() => {
                  setFrom(localInput(Math.max(Date.now(), Date.parse(w.from))));
                  setTo(localInput(Date.parse(w.to)));
                }}
              >
                {formatRange(w)}
              </button>
            ))}
          </div>
        ) : null}
        <label className={styles.label}>
          Od
          <input
            type="datetime-local"
            className={styles.input}
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            data-testid="reserve-from"
          />
        </label>
        <label className={styles.label}>
          Do
          <input
            type="datetime-local"
            className={styles.input}
            value={to}
            onChange={(e) => setTo(e.target.value)}
            data-testid="reserve-to"
          />
        </label>
        <label className={styles.label}>
          Vzkaz majiteli (nepovinné)
          <input
            className={styles.input}
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <ErrorLine error={error} />
        <Button
          variant="accent"
          disabled={busy || !!blocked || !me}
          data-testid="reserve-submit"
          onClick={() =>
            void run(async () => {
              await create(
                'reservation',
                {
                  offer: offer.hash,
                  window: toIsoRange({ from, to }),
                  ...(note.trim() ? { note: note.trim() } : {}),
                },
                {
                  instance: offer.instance,
                  visibility: 'private',
                  audience: [offer.record.author],
                },
              );
              toast.show(
                charging
                  ? 'Rezervace odešla. Majitelova aplikace ji potvrdí podle pravidel.'
                  : 'Žádost odešla majiteli.',
              );
              onChanged();
            })
          }
        >
          Rezervovat
        </Button>
        {mine.length ? (
          <ul className={styles.list} aria-label="Moje rezervace">
            {mine.map((r) => (
              <li key={r.hash} className={styles.item} data-testid="my-reservation">
                <span>{formatRange(r.body.window)}</span>
                <span className={styles.meta}>
                  {permitFor(records.permits, r)
                    ? 'potvrzeno, máš povolenku'
                    : 'čeká na potvrzení majitele'}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Card>
  );
}

/** Permits of the current identity for this offer, with the state of the charging. */
export function PermitPanel({
  offer,
  records,
  me,
  children,
}: {
  offer: OfferView;
  records: OfferRecords;
  me: string;
  onChanged: () => void;
  children: (permit: Typed<'permit'>) => ReactNode;
}) {
  const mine = records.permits.filter((p) => p.body.holder === me);
  if (!mine.length) return null;
  return (
    <Card title="Tvoje povolenky">
      <ul className={styles.list}>
        {mine.map((permit) => {
          const usage = latestUsage(records.usages, permit.hash);
          return (
            <li key={permit.hash} className={styles.stack} data-testid="my-permit">
              <div className={styles.item}>
                <span className={styles.itemText}>
                  <strong>{formatRange(permit.body.window)}</strong>
                  {permit.body.rules ? (
                    <span className={styles.meta}>{permit.body.rules}</span>
                  ) : null}
                </span>
                <span className={styles.meta}>podepsal majitel</span>
              </div>
              {offer.body.kind === 'parking' ? (
                <p className={styles.meta}>
                  Na stání ukaž povolenku a naskenuj kód na cedulce, ať víš, že je opravdu od
                  majitele.
                </p>
              ) : null}
              {usage ? <UsageState usage={usage} /> : children(permit)}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function UsageState({ usage }: { usage: Typed<'usage'> }) {
  const { status, energyWh, amount, paymentCode } = usage.body;
  if (status === 'started') {
    return (
      <p className={styles.ok} data-testid="usage-state">
        Nabíjí se. Po odpojení ti tu naskočí spotřeba a QR platba.
      </p>
    );
  }
  if (status === 'ended') {
    return (
      <div className={styles.stack} data-testid="usage-state">
        <p>
          Hotovo: {((energyWh ?? 0) / 1000).toFixed(2).replace('.', ',')} kWh,{' '}
          <strong>{formatMoney(amount ?? 0)}</strong>
        </p>
        {paymentCode ? (
          <Qr text={paymentCode} label="QR platba za nabíjení" testId="payment-qr" />
        ) : null}
        <p className={styles.meta}>
          Zaplať v bance mimo platformu. Další nabíjení si zarezervuješ, až majitel potvrdí platbu.
        </p>
      </div>
    );
  }
  return (
    <p className={styles.ok} data-testid="usage-state">
      Zaplaceno a potvrzeno majitelem. Díky!
    </p>
  );
}

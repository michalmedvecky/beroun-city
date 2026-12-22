import { Button, Card, Tag, useToast } from '@beroun/ui';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useDemoState } from '../../demo/DemoState';
import styles from '../messages/messages.module.css';
import { durationWords, officeApi, type SpeedRow } from './api';
import { AppHead } from '../../visual/AppHead';

/** `/app/urad/rychlost`: how fast departments answer public questions. */
export function Speed() {
  const { instance } = useDemoState();
  const [rows, setRows] = useState<SpeedRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = () =>
      officeApi
        .speed(instance)
        .then((res) => active && setRows(res.departments))
        .catch((e: unknown) => active && setError(e instanceof Error ? e.message : String(e)));
    void load();
    const timer = setInterval(() => void load(), 10_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [instance]);

  return (
    <div className={styles.stack}>
      <Link to="/app/urad" className={styles.back}>
        ← Úřad
      </Link>
      <AppHead
        motif="gate"
        lead={
          <>
            Spočítané z veřejných dotazů a odpovědí v demu. Počítá se doba od dotazu k první
            odpovědi, uprostřed (medián).
          </>
        }
      >
        Jak rychle úřad odpovídá
      </AppHead>
      {error ? <p className={styles.error}>{error}</p> : null}
      <ul className={styles.list} data-testid="speed">
        {(rows ?? []).map((row) => {
          const share = row.asked ? Math.round((row.answered / row.asked) * 100) : 0;
          return (
            <li key={row.institution} className={styles.link} data-testid="speed-row">
              <span className={styles.linkTitle}>{row.name}</span>
              <span className={styles.meta}>
                Dotazů {row.asked}, odpovězeno {row.answered}
                {row.waiting ? `, čeká ${row.waiting}` : ''} ·{' '}
                {row.medianSeconds === null
                  ? 'zatím bez odpovědi'
                  : `obvykle za ${durationWords(row.medianSeconds)}`}
              </span>
              <span className={styles.bar} role="img" aria-label={`Odpovězeno ${share} % dotazů`}>
                <span className={styles.barFill} style={{ width: `${share}%` }} />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ------------------------------------------------------------------ appointment (naoko)

const SERVICES = [
  'Občanský průkaz',
  'Cestovní pas',
  'Řidičský průkaz',
  'Parkovací karta',
  'Ohlášení pobytu',
];

const STAGES = ['Přijato', 'Zpracovává se', 'Připraveno k vyzvednutí'];

interface Booking {
  service: string;
  slot: string;
  stage: number;
}

const STORAGE_KEY = 'beroun.office.booking';

function slots(): string[] {
  const out: string[] = [];
  const day = new Date();
  while (out.length < 6) {
    day.setDate(day.getDate() + 1);
    if (day.getDay() === 0 || day.getDay() === 6) continue;
    for (const [h, m] of [
      [9, 0],
      [13, 30],
    ] as const) {
      const d = new Date(day);
      d.setHours(h, m, 0, 0);
      out.push(d.toISOString());
    }
  }
  return out.slice(0, 6);
}

function readBooking(): Booking | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Booking) : null;
  } catch {
    return null;
  }
}

/** `/app/urad/termin`: booking, status of a request and a reminder. Everything here is pretend. */
export function Appointment() {
  const toast = useToast();
  const options = useMemo(() => slots(), []);
  const [service, setService] = useState(SERVICES[0] as string);
  const [slot, setSlot] = useState(options[0] as string);
  const [booking, setBooking] = useState<Booking | null>(readBooking);
  const [reminder, setReminder] = useState(false);

  function save(next: Booking | null) {
    setBooking(next);
    try {
      if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Without storage the demo still works until the page is closed.
    }
  }

  const when = (iso: string) =>
    new Date(iso).toLocaleString('cs-CZ', {
      weekday: 'short',
      day: 'numeric',
      month: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  return (
    <div className={styles.stack}>
      <Link to="/app/urad" className={styles.back}>
        ← Úřad
      </Link>
      <AppHead motif="gate">Termín na úřadě</AppHead>
      <p className={styles.notice} data-testid="appointment-naoko">
        Tohle je jen předvedení. Žádný termín se nikam neodešle a úřad o něm neví.
      </p>

      {!booking ? (
        <Card title="Rezervace">
          <label className={styles.label}>
            Co potřebuješ vyřídit
            <select
              className={styles.select}
              value={service}
              onChange={(e) => setService(e.target.value)}
              data-testid="booking-service"
            >
              {SERVICES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className={styles.label}>
            Termín
            <select
              className={styles.select}
              value={slot}
              onChange={(e) => setSlot(e.target.value)}
              data-testid="booking-slot"
            >
              {options.map((o) => (
                <option key={o} value={o}>
                  {when(o)}
                </option>
              ))}
            </select>
          </label>
          <Button
            variant="accent"
            block
            data-testid="booking-confirm"
            onClick={() => save({ service, slot, stage: 0 })}
          >
            Potvrdit rezervaci (naoko)
          </Button>
        </Card>
      ) : (
        <Card title="Tvoje rezervace (naoko)">
          <p data-testid="booking-summary">
            {booking.service}, {when(booking.slot)}
          </p>
          <ol className={styles.list} aria-label="Stav žádosti" data-testid="booking-stages">
            {STAGES.map((stage, index) => (
              <li key={stage}>
                <Tag
                  tone={
                    index < booking.stage
                      ? 'success'
                      : index === booking.stage
                        ? 'accent'
                        : 'neutral'
                  }
                >
                  {index + 1}. {stage}
                </Tag>
              </li>
            ))}
          </ol>
          <div className={styles.row}>
            <Button
              variant="outline"
              size="sm"
              disabled={booking.stage >= STAGES.length - 1}
              data-testid="booking-advance"
              onClick={() => save({ ...booking, stage: booking.stage + 1 })}
            >
              Posunout stav (naoko)
            </Button>
            <Button variant="outline" size="sm" onClick={() => save(null)}>
              Zrušit rezervaci
            </Button>
          </div>
        </Card>
      )}

      <Card title="Připomínky">
        <p className={styles.meta}>Takhle by ti úřad připomněl, co se blíží:</p>
        <p className={styles.notice} data-testid="reminder-example">
          Za měsíc ti končí platnost občanky. Chceš si rezervovat termín na novou?
        </p>
        <Button
          variant="outline"
          size="sm"
          data-testid="reminder-toggle"
          onClick={() => {
            setReminder(true);
            toast.show('Připomínka je zapnutá (naoko). Nic se ti nepošle.');
          }}
        >
          {reminder ? 'Připomínka zapnutá (naoko)' : 'Připomenout mi to'}
        </Button>
      </Card>
    </div>
  );
}

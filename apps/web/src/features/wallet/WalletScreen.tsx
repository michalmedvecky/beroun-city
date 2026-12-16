import { createSignedCode, type BodyOf, type RecordItem } from '@beroun/records';
import { BottomSheet, Button, Card, Field, Switch, Tag, useToast } from '@beroun/ui';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { QrCode } from '../identity/components';
import { useIdentity } from '../../identity/useIdentity';
import { identityStore } from '../../identity/store';
import { useRecords } from '../../records/useRecords';
import { clockSpeed, demoNow, setClockSpeed, useDemoNow } from '../today/clock';
import { formatDateTime, formatTime } from '../today/dates';
import { useDeviceSetting } from '../today/storage';
import { useMyRecords } from './data';
import {
  DURATIONS,
  EXTENSIONS,
  FEES,
  STARTING_CREDIT,
  ZONES,
  feeDue,
  isPlate,
  normalizePlate,
  ticketPrice,
  type Zone,
} from './rules';
import styles from './WalletScreen.module.css';

type Ticket = BodyOf<'parkingTicket'>;
type Payment = BodyOf<'feePayment'>;
type CardBody = BodyOf<'walletCard'>;

type Tab = 'parking' | 'fees' | 'cards';

const crownFormat = new Intl.NumberFormat('cs-CZ');
const kc = (amount: number) => `${crownFormat.format(amount)} Kč`;

function secondsLeft(ticket: Ticket, now: number): number {
  return Math.max(0, Math.round((Date.parse(ticket.endsAt) - now) / 1000));
}

function countdown(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** `/app/penezenka`: parking, fees and cards. Payments are pretended; the records are real. */
export default function WalletScreen() {
  const { tier } = useIdentity();
  const [tab, setTab] = useState<Tab>('parking');
  const tickets = useMyRecords('parkingTicket');
  const payments = useMyRecords('feePayment');
  const cards = useMyRecords('walletCard');
  const [speed, setSpeed] = useState(clockSpeed());

  const spent = useMemo(
    () =>
      tickets.items.reduce((sum, i) => sum + (i.record.body as Ticket).amount, 0) +
      payments.items.reduce((sum, i) => sum + (i.record.body as Payment).amount, 0),
    [tickets.items, payments.items],
  );
  const balance = STARTING_CREDIT - spent;
  const resident = tier === 'resident' || tier === 'citizen';

  return (
    <div className={styles.stack}>
      <h1 className={styles.title}>Peněženka</h1>
      <Card>
        <p className={styles.balance} data-testid="wallet-balance">
          {kc(balance)}
        </p>
        <p className={styles.muted}>
          Ukázkový zůstatek. Začínáš s {kc(STARTING_CREDIT)} vymyšlených peněz, nic se neplatí
          doopravdy.
        </p>
      </Card>

      <div className={styles.tabs} role="group" aria-label="Části peněženky">
        {(
          [
            ['parking', 'Parkování'],
            ['fees', 'Poplatky'],
            ['cards', 'Průkazky'],
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            variant={tab === id ? 'primary' : 'outline'}
            size="sm"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
          >
            {label}
          </Button>
        ))}
      </div>

      {tab === 'parking' ? (
        <Parking tickets={tickets.items} onCreated={tickets.add} balance={balance} />
      ) : null}
      {tab === 'fees' ? (
        resident ? (
          <Fees payments={payments.items} onCreated={payments.add} balance={balance} />
        ) : (
          <NeedResident what="Poplatky" />
        )
      ) : null}
      {tab === 'cards' ? (
        resident ? (
          <Cards cards={cards.items} onCreated={cards.add} />
        ) : (
          <NeedResident what="Průkazky" />
        )
      ) : null}

      <Card title="Čas dema">
        <Switch
          label="Zrychlit čas 60×"
          checked={speed > 1}
          onChange={(on) => {
            setClockSpeed(on ? 60 : 1);
            setSpeed(on ? 60 : 1);
          }}
        />
        <p className={styles.muted}>
          Jen pro ukázku: hodinový lístek skončí za minutu. Zrychlí se jen odpočet a termíny v téhle
          obrazovce, záznamy dál nesou skutečný čas.
        </p>
      </Card>
    </div>
  );
}

function NeedResident({ what }: { what: string }) {
  return (
    <Card title={what}>
      <p>
        {what} jsou pro ty, kdo bydlí v Berouně. Ověř se v části{' '}
        <Link to="/app/identita">Já a ověření</Link> nebo se přepni na jinou roli.
      </p>
    </Card>
  );
}

// ---------------------------------------------------------------- parking

function Parking({
  tickets,
  onCreated,
  balance,
}: {
  tickets: RecordItem[];
  onCreated: (item: RecordItem) => void;
  balance: number;
}) {
  const { create } = useRecords();
  const toast = useToast();
  const now = useDemoNow(250);
  const [zoneId, setZoneId] = useState('A');
  const [minutes, setMinutes] = useState(60);
  const [plate, setPlate] = useDeviceSetting<string>('plate', '');
  const [typed, setDraft] = useState<string | null>(null);
  const draft = typed ?? plate;
  const [busy, setBusy] = useState(false);

  const zone = ZONES.find((z) => z.id === zoneId) as Zone;
  const price = ticketPrice(zone, minutes);
  const normalized = normalizePlate(draft);
  const plateOk = isPlate(normalized);

  const parsed = tickets
    .map((item) => ({ item, ticket: item.record.body as Ticket }))
    .sort((a, b) => b.ticket.endsAt.localeCompare(a.ticket.endsAt));
  const running = parsed.filter(({ ticket }) => secondsLeft(ticket, now) > 0);
  const past = parsed.filter(({ ticket }) => secondsLeft(ticket, now) === 0);

  async function buy(
    body: Omit<Ticket, 'startsAt' | 'endsAt' | 'amount'> & { minutes: number; startAt?: number },
  ) {
    const startsAt = body.startAt ?? demoNow();
    const cost = ticketPrice(ZONES.find((z) => z.id === body.zone) as Zone, body.minutes);
    if (cost > balance) {
      toast.show('Na tohle už nemáš v ukázkové peněžence dost.');
      return;
    }
    setBusy(true);
    try {
      const item = await create('parkingTicket', {
        zone: body.zone,
        plate: body.plate,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(startsAt + body.minutes * 60_000).toISOString(),
        amount: cost,
        ...(body.extends ? { extends: body.extends } : {}),
      });
      onCreated(item);
      toast.show(body.extends ? 'Lístek je prodloužený.' : 'Lístek je zaplacený (naoko).');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Lístek se nepovedl koupit.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {running.map(({ item, ticket }) => {
        const left = secondsLeft(ticket, now);
        return (
          <Card key={item.hash} title={`Běží: ${ticket.plate}`} data-testid="running-ticket">
            <p className={styles.countdown} data-testid="ticket-countdown" aria-live="off">
              {countdown(left)}
            </p>
            <p className={styles.muted}>
              Zóna {ticket.zone} · do {formatTime(Date.parse(ticket.endsAt))} · {kc(ticket.amount)}
            </p>
            <div className={styles.row}>
              {EXTENSIONS.map((ext) => (
                <Button
                  key={ext.minutes}
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void buy({
                      zone: ticket.zone,
                      plate: ticket.plate,
                      minutes: ext.minutes,
                      startAt: Date.parse(ticket.endsAt),
                      extends: item.hash,
                    })
                  }
                >
                  {ext.label}
                </Button>
              ))}
            </div>
          </Card>
        );
      })}

      <Card title="Zaplatit parkování">
        <div className={styles.field}>
          <span className={styles.label} id="zone-label">
            Zóna
          </span>
          <div className={styles.row} role="group" aria-labelledby="zone-label">
            {ZONES.map((z) => (
              <Button
                key={z.id}
                variant={zoneId === z.id ? 'primary' : 'outline'}
                size="sm"
                aria-pressed={zoneId === z.id}
                onClick={() => setZoneId(z.id)}
              >
                {z.name} ({z.rate} Kč/h)
              </Button>
            ))}
          </div>
        </div>
        <Field
          label="SPZ"
          value={draft}
          autoComplete="off"
          autoCapitalize="characters"
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => plateOk && setPlate(normalized)}
          error={draft && !plateOk ? 'Zadej celou SPZ, třeba 1AB 2345.' : undefined}
        />
        <div className={styles.field}>
          <span className={styles.label} id="duration-label">
            Na jak dlouho
          </span>
          <div className={styles.row} role="group" aria-labelledby="duration-label">
            {DURATIONS.map((d) => (
              <Button
                key={d.minutes}
                variant={minutes === d.minutes ? 'primary' : 'outline'}
                size="sm"
                aria-pressed={minutes === d.minutes}
                onClick={() => setMinutes(d.minutes)}
              >
                {d.label}
              </Button>
            ))}
          </div>
        </div>
        <Button
          variant="accent"
          block
          disabled={busy || !plateOk}
          onClick={() => {
            setPlate(normalized);
            void buy({ zone: zoneId, plate: normalized, minutes });
          }}
        >
          Zaplatit {kc(price)}
        </Button>
      </Card>

      {past.length > 0 ? (
        <Card title="Skončené lístky">
          <ul className={styles.list} data-testid="past-tickets">
            {past.slice(0, 5).map(({ item, ticket }) => (
              <li key={item.hash}>
                <Tag>skončil</Tag> {ticket.plate}, zóna {ticket.zone},{' '}
                {formatDateTime(Date.parse(ticket.startsAt))} až{' '}
                {formatTime(Date.parse(ticket.endsAt))}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------- fees

function Fees({
  payments,
  onCreated,
  balance,
}: {
  payments: RecordItem[];
  onCreated: (item: RecordItem) => void;
  balance: number;
}) {
  const { create } = useRecords();
  const toast = useToast();
  const now = useDemoNow(60_000);
  const [busy, setBusy] = useState<string | null>(null);
  const paid = new Set(
    payments.map((i) => {
      const body = i.record.body as Payment;
      return `${body.fee}:${body.period}`;
    }),
  );

  async function pay(id: 'dog' | 'waste', period: string, amount: number) {
    if (amount > balance) {
      toast.show('Na tohle už nemáš v ukázkové peněžence dost.');
      return;
    }
    setBusy(id);
    try {
      const item = await create('feePayment', { fee: id, period, amount });
      onCreated(item);
      toast.show('Zaplaceno (naoko).');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Platba se nepovedla.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card title="Poplatky">
      <p className={styles.muted}>
        Ukázkové poplatky a vymyšlené termíny: pes je splatný poslední den tohoto měsíce, odpad
        příštího.
      </p>
      <ul className={styles.list} data-testid="fees">
        {FEES.map((fee) => {
          const due = feeDue(fee, now);
          const isPaid = paid.has(`${fee.id}:${due.period}`);
          return (
            <li key={fee.id} className={styles.fee}>
              <div>
                <strong>{fee.title}</strong>
                <div className={styles.muted}>
                  {kc(fee.amount)}, splatné {due.due.split('-').reverse().join('. ')}
                  {!isPaid && due.daysLeft <= 30 ? (
                    <>
                      {' '}
                      <Tag tone="warn">
                        {due.daysLeft < 0 ? 'po splatnosti' : `zbývá ${due.daysLeft} dní`}
                      </Tag>
                    </>
                  ) : null}
                </div>
              </div>
              {isPaid ? (
                <Tag tone="success">zaplaceno</Tag>
              ) : (
                <Button
                  variant="accent"
                  size="sm"
                  disabled={busy !== null}
                  onClick={() => void pay(fee.id, due.period, fee.amount)}
                  aria-label={`Zaplatit: ${fee.title}`}
                >
                  Zaplatit
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

// ---------------------------------------------------------------- cards

function Cards({
  cards,
  onCreated,
}: {
  cards: RecordItem[];
  onCreated: (item: RecordItem) => void;
}) {
  const { create } = useRecords();
  const toast = useToast();
  const [shown, setShown] = useState<CardBody | null>(null);

  async function add(kind: CardBody['kind']) {
    const number = `DEMO-${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      const item = await create('walletCard', {
        kind,
        title: kind === 'library' ? 'Městská knihovna' : 'Vstup: městské muzeum',
        number,
        issuer: kind === 'library' ? 'Knihovna (ukázka)' : 'Muzeum (ukázka)',
      });
      onCreated(item);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Průkazku se nepovedlo přidat.');
    }
  }

  return (
    <>
      <Card title="Moje průkazky">
        {cards.length === 0 ? (
          <p className={styles.muted}>Zatím žádná. Přidej si ukázkovou.</p>
        ) : (
          <ul className={styles.list} data-testid="cards">
            {cards.map((item) => {
              const card = item.record.body as CardBody;
              return (
                <li key={item.hash} className={styles.card}>
                  <strong>{card.title}</strong>
                  <span className={styles.muted}>
                    {card.issuer} · č. {card.number}
                  </span>
                  <Button size="sm" variant="outline" onClick={() => setShown(card)}>
                    Ukázat kód
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
        <div className={styles.row}>
          <Button variant="outline" size="sm" onClick={() => void add('library')}>
            Přidat průkazku do knihovny
          </Button>
          <Button variant="outline" size="sm" onClick={() => void add('entry')}>
            Přidat vstup
          </Button>
        </div>
        <p className={styles.muted}>
          Průkazku v demu nevydává knihovna ani muzeum, přidáš si ji sám.
        </p>
      </Card>
      <CardCode card={shown} onClose={() => setShown(null)} />
    </>
  );
}

/** Shows a short-lived signed code of the card. Nobody checks it at a door in the demo. */
function CardCode({ card, onClose }: { card: CardBody | null; onClose: () => void }) {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    if (!card) return;
    let active = true;
    const refresh = async () => {
      const who = await identityStore.current();
      const next = await createSignedCode(
        'wallet-card',
        { identity: who.identity, card: card.number },
        who.signer,
        { ttlSeconds: 60 },
      );
      if (active) setCode(next);
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 45_000);
    return () => {
      active = false;
      window.clearInterval(timer);
      setCode(null);
    };
  }, [card]);
  return (
    <BottomSheet open={card !== null} onClose={onClose} title={card?.title ?? 'Průkazka'}>
      {card ? (
        <div className={styles.stack}>
          {code ? (
            <QrCode text={code} label={`Kód průkazky ${card.number}`} />
          ) : (
            <p>Chystám kód…</p>
          )}
          <p className={styles.muted}>
            Číslo {card.number}. Kód se každou chvíli obnoví. V demu ho nic nečte.
          </p>
        </div>
      ) : null}
    </BottomSheet>
  );
}

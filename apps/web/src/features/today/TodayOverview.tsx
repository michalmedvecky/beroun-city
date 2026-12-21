import { RecordTypes, type BodyOf } from '@beroun/records';
import { Button, Card, Tag } from '@beroun/ui';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useDemoState } from '../../demo/DemoState';
import { useIdentity } from '../../identity/useIdentity';
import { useFriendship, useNicknames, nameOf } from '../../identity/data';
import { useSharedRecords } from './live';
import { FEATURES } from '../registry';
import { useMyRecords } from '../wallet/data';
import { FEES, feeDue } from '../wallet/rules';
import { useActiveAlerts } from './alerts';
import { demoNow, useDemoNow, useRealNow } from './clock';
import { formatDay, formatDateTime, formatTime } from './dates';
import {
  eventsBetween,
  extraCard,
  mentionsStreet,
  todayRange,
  wasteFor,
  weekRange,
  weekendRange,
  type DayMode,
  type Timed,
} from './overview';
import { StreetPicker } from './StreetPicker';
import { useDeviceSetting, useStreet } from './storage';
import { TransportCard } from './Transport';
import styles from './Today.module.css';
import { Landscape, isFloodAlert, useMood } from '../../visual/Landscape';

type EventBody = BodyOf<'event'>;

const DAY_MODES: readonly { id: DayMode; label: string }[] = [
  { id: 'auto', label: 'Podle data' },
  { id: 'friday', label: 'Pátek' },
  { id: 'sunday', label: 'Neděle' },
];

function featureLink(id: string): string | null {
  const feature = FEATURES.find((f) => f.id === id);
  return feature ? `/app/${feature.path}` : null;
}

/**
 * The morning overview: what matters today for me and my street, in two
 * screens. It ends. It is the first thing in the app home.
 */
export function TodayOverview() {
  const { instance } = useDemoState();
  const { identity, tier } = useIdentity();
  const now = useDemoNow(30_000);
  const [street] = useStreet();
  const [pickingStreet, setPickingStreet] = useState(false);
  const [dayMode, setDayMode] = useDeviceSetting<DayMode>('dayMode', 'auto');

  const eventRecords = useSharedRecords(RecordTypes.event.type, instance, 200);
  const events = useMemo<Timed<EventBody>[]>(
    () =>
      eventRecords.items
        .filter((i) => i.record.visibility === 'public')
        .map((i) => {
          const body = i.record.body as EventBody;
          return { hash: i.hash, body, startsAt: Date.parse(body.startsAt) };
        }),
    [eventRecords.items],
  );

  const mood = useMood();
  const alerts = useActiveAlerts();
  const closures = useMemo(
    () =>
      street
        ? alerts.filter(
            (a) => a.level === 'info' && mentionsStreet([a.area, a.title, a.text], street),
          )
        : [],
    [alerts, street],
  );

  const waste = street ? wasteFor(events, street, now) : [];
  const [dayFrom, dayTo] = todayRange(now);
  const today = eventsBetween(events, dayFrom, dayTo).slice(0, 3);
  const extra = extraCard(dayMode, now);
  const [extraFrom, extraTo] = extra === 'weekend' ? weekendRange(now) : weekRange(now);
  const extraEvents = extra ? eventsBetween(events, extraFrom, extraTo).slice(0, 5) : [];

  return (
    <div className={styles.stack} data-testid="today">
      <header className={styles.head} data-mood={mood}>
        <Landscape
          className={styles.headLandscape}
          height={230}
          mood={mood}
          flood={alerts.some(isFloodAlert)}
        />
        <p className={styles.date}>{formatDay(now)}</p>
        <h1 className={styles.title}>Dnes v Berouně</h1>
      </header>

      <Card className={styles.street}>
        {street && !pickingStreet ? (
          <div className={styles.streetRow}>
            <p className={styles.strong} data-testid="my-street">
              Moje ulice: {street}
            </p>
            <Button size="sm" variant="ghost" onClick={() => setPickingStreet(true)}>
              Změnit
            </Button>
          </div>
        ) : (
          <>
            <h2 className={styles.h2}>Moje ulice</h2>
            <p className={styles.muted}>
              Vyber ulici a přehled ti ukáže svoz, uzavírky a závady od tebe z okolí.
            </p>
            <StreetPicker onDone={() => setPickingStreet(false)} />
          </>
        )}
      </Card>

      <Card title="Svoz odpadu">
        {!street ? (
          <p className={styles.muted}>Vyber ulici a ukážu ti, kdy k tobě popeláři přijedou.</p>
        ) : waste.length === 0 ? (
          <p className={styles.muted}>Pro ulici {street} teď nemáme žádný svoz.</p>
        ) : (
          <ul className={styles.rows} data-testid="waste">
            {waste.map((e) => (
              <li key={e.hash}>
                <strong>{e.body.title.split(':')[0]}</strong>
                <span className={styles.muted}> · {formatDateTime(e.startsAt)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className={styles.source}>
          Rozpis je smyšlený pro demo, otevřená data o svozu neexistují. Skutečný rozpis je na webu
          města.
        </p>
      </Card>

      <Card title="Uzavírky a odstávky">
        {closures.length === 0 ? (
          <p className={styles.muted}>
            {street
              ? `Na ulici ${street} nic neuzavíráme.`
              : 'Vyber ulici a ukážu ti, co se jí týká.'}
          </p>
        ) : (
          <ul className={styles.rows} data-testid="closures">
            {closures.map((a) => (
              <li key={a.hash}>
                <strong>{a.title}</strong>
                <div className={styles.muted}>{a.text}</div>
              </li>
            ))}
          </ul>
        )}
        <p className={styles.source}>
          Uzavírky a odstávky jsou v demu vymyšlené, strojová data o nich město neposkytuje.
        </p>
      </Card>

      <Card title="Vlaky a autobusy">
        <TransportCard />
      </Card>

      <Card title="Akce dnes">
        {today.length === 0 ? (
          <p className={styles.muted}>Dnes se nic zvláštního neděje.</p>
        ) : (
          <ul className={styles.rows} data-testid="events-today">
            {today.map((e) => (
              <li key={e.hash}>
                <strong>{e.body.title}</strong>
                <span className={styles.muted}>
                  {' '}
                  · {formatTime(e.startsAt)}
                  {e.body.place ? `, ${e.body.place.name}` : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {extra ? (
        <Card title={extra === 'weekend' ? 'Co o víkendu' : 'Týden v Berouně'}>
          {extraEvents.length === 0 ? (
            <p className={styles.muted}>V kalendáři zatím nic není.</p>
          ) : (
            <ul className={styles.rows} data-testid="extra-card">
              {extraEvents.map((e) => (
                <li key={e.hash}>
                  <strong>{e.body.title}</strong>
                  <span className={styles.muted}> · {formatDateTime(e.startsAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}

      <WeeklyQuestion />

      {identity ? <FriendsNews me={identity} instance={instance} /> : null}

      <Reminders tier={tier} />

      <p className={styles.end} data-testid="today-end">
        To je vše na dnes. Hezký den!
      </p>

      <div className={styles.demoSwitch}>
        <span className={styles.muted} id="day-switch">
          Den v demu
        </span>
        <div className={styles.row} role="group" aria-labelledby="day-switch">
          {DAY_MODES.map((mode) => (
            <Button
              key={mode.id}
              size="sm"
              variant={dayMode === mode.id ? 'primary' : 'outline'}
              aria-pressed={dayMode === mode.id}
              onClick={() => setDayMode(mode.id)}
            >
              {mode.label}
            </Button>
          ))}
        </div>
        <p className={styles.source}>
          V pátek se ukáže „Co o víkendu“, v neděli „Týden v Berouně“. V demu to jde přepnout
          kdykoli.
        </p>
      </div>
    </div>
  );
}

function WeeklyQuestion() {
  const { instance } = useDemoState();
  const polls = useSharedRecords(RecordTypes.poll.type, instance, 50);
  const now = useRealNow(60_000);
  const weekly = polls.items
    .map((i) => ({ hash: i.hash, body: i.record.body as BodyOf<'poll'> }))
    .find(
      (p) =>
        p.body.kind === 'weekly' &&
        Date.parse(p.body.opensAt) <= now &&
        now < Date.parse(p.body.closesAt),
    );
  const link = featureLink('voting');
  return (
    <Card title="Otázka týdne">
      {weekly ? (
        <>
          <p className={styles.strong}>{weekly.body.question}</p>
          <Link to={link ?? '/app'} className={styles.link}>
            {link ? 'Odpovědět' : 'Hlasování přibude na rozcestí'}
          </Link>
        </>
      ) : (
        <p className={styles.muted}>Tenhle týden žádná otázka není.</p>
      )}
    </Card>
  );
}

function FriendsNews({ me, instance }: { me: string; instance: string }) {
  const friendship = useFriendship(me);
  const posts = useSharedRecords(RecordTypes.post.type, instance, 100);
  const friendIds = new Set(friendship.friends);
  const news = posts.items
    .filter((i) => friendIds.has(i.record.author) && i.record.visibility === 'public')
    .slice(0, 3);
  const names = useNicknames(news.map((i) => i.record.author));
  return (
    <Card title="Co nového u kámošů">
      {friendship.friends.length === 0 ? (
        <p className={styles.muted}>
          Zatím nemáš kámoše. Přidáš je v <Link to="/app/identita">Já a ověření</Link>.
        </p>
      ) : news.length === 0 ? (
        <p className={styles.muted}>Kámoši teď mlčí.</p>
      ) : (
        <ul className={styles.rows} data-testid="friends-news">
          {news.map((i) => (
            <li key={i.hash}>
              <strong>{nameOf(names, i.record.author)}</strong>
              <div className={styles.clamp}>{(i.record.body as BodyOf<'post'>).text}</div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Things that need me today: a ticket that is running, a fee that is due soon. */
function Reminders({ tier }: { tier: string }) {
  const tickets = useMyRecords('parkingTicket');
  const payments = useMyRecords('feePayment');
  const now = useDemoNow(30_000);
  const resident = tier === 'resident' || tier === 'citizen';
  const running = tickets.items.filter(
    (i) => Date.parse((i.record.body as BodyOf<'parkingTicket'>).endsAt) > demoNow(),
  );
  const paid = new Set(
    payments.items.map((i) => {
      const b = i.record.body as BodyOf<'feePayment'>;
      return `${b.fee}:${b.period}`;
    }),
  );
  const due = resident
    ? FEES.map((fee) => feeDue(fee, now)).filter(
        (d) => d.daysLeft <= 30 && !paid.has(`${d.fee.id}:${d.period}`),
      )
    : [];
  if (running.length === 0 && due.length === 0) return null;
  return (
    <Card title="Připomínky">
      <ul className={styles.rows} data-testid="reminders">
        {running.length > 0 ? (
          <li>
            <Tag tone="accent">parkování</Tag> Máš běžící lístek.{' '}
            <Link to="/app/penezenka">Otevřít peněženku</Link>
          </li>
        ) : null}
        {due.map((d) => (
          <li key={d.fee.id}>
            <Tag tone="warn">poplatek</Tag> {d.fee.title}, splatné{' '}
            {d.due.split('-').reverse().join('. ')}. <Link to="/app/penezenka">Zaplatit</Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

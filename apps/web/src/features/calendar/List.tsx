import { Button, Tag } from '@beroun/ui';
import { useState } from 'react';
import { Link } from 'react-router';
import { useIdentity } from '../../identity/useIdentity';
import { styles, formatWhen } from '../clubs/shared';
import { Cover } from '../../visual/Cover';
import { SOURCES, useEvents, type EventView, type SourceKey } from './data';
import { eventEmoji } from './picture';

type When = 'today' | 'week' | 'month' | 'all';

function inRange(event: EventView, when: When, now: number): boolean {
  const start = Date.parse(event.body.startsAt);
  const end = Date.parse(event.body.endsAt ?? event.body.startsAt);
  if (end < now - 3_600_000) return false; // already over
  const day = 86_400_000;
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  if (when === 'today') return start < midnight.getTime();
  if (when === 'week') return start < now + 7 * day;
  if (when === 'month') return start < now + 31 * day;
  return true;
}

export default function List() {
  const { tier } = useIdentity();
  const { events, loaded, error } = useEvents();
  const [when, setWhen] = useState<When>('month');
  const [where, setWhere] = useState('');
  const [place, setPlace] = useState('');
  const [forWho, setForWho] = useState('');
  const [source, setSource] = useState<SourceKey | ''>('');
  const [now] = useState(() => Date.now());
  const shown = events.filter(
    (event) =>
      inRange(event, when, now) &&
      (!where || event.item.record.instance === where) &&
      (!place || (event.body.place?.name ?? '').toLowerCase().includes(place.toLowerCase())) &&
      (!forWho ||
        (forWho === 'všichni'
          ? !event.body.audience?.some((a) => ['děti', 'rodiny', 'senioři'].includes(a))
          : event.body.audience?.includes(forWho))) &&
      (!source || event.source === source),
  );

  return (
    <div className={styles.stack}>
      <h1 className={styles.title}>Kalendář</h1>
      <p className={styles.lead}>
        Akce města, muzea, spolků a kámošů v jednom. Z Berouna i z Králova Dvora.
      </p>
      <div className={styles.row}>
        <Link to="/app/kalendar/nova">
          <Button variant="accent" disabled={tier === 'anonymous'}>
            Vytvořit akci
          </Button>
        </Link>
        {tier === 'anonymous' ? (
          <span className={styles.meta}>Akci vytvoří ověřený člověk. Ověř se v Já a ověření.</span>
        ) : null}
      </div>

      <details>
        <summary className={styles.label}>Filtry: kdy, kde, pro koho, zdroj</summary>
        <form
          className={styles.stack}
          aria-label="Filtry kalendáře"
          onSubmit={(e) => e.preventDefault()}
        >
          <label className={styles.label}>
            Kdy
            <select
              className={styles.select}
              value={when}
              onChange={(e) => setWhen(e.target.value as When)}
              data-testid="filter-when"
            >
              <option value="today">Dnes</option>
              <option value="week">Do týdne</option>
              <option value="month">Do měsíce</option>
              <option value="all">Vše</option>
            </select>
          </label>
          <label className={styles.label}>
            Kde
            <select
              className={styles.select}
              value={where}
              onChange={(e) => setWhere(e.target.value)}
              data-testid="filter-where"
            >
              <option value="">Beroun i Králův Dvůr</option>
              <option value="beroun">Beroun</option>
              <option value="kralovy-dvur">Králův Dvůr</option>
            </select>
          </label>
          <label className={styles.label}>
            Místo obsahuje
            <input
              className={styles.select}
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              placeholder="třeba náměstí"
            />
          </label>
          <label className={styles.label}>
            Pro koho
            <select
              className={styles.select}
              value={forWho}
              onChange={(e) => setForWho(e.target.value)}
              data-testid="filter-who"
            >
              <option value="">Pro všechny</option>
              <option value="děti">Děti</option>
              <option value="rodiny">Rodiny</option>
              <option value="senioři">Senioři</option>
              <option value="všichni">Bez omezení</option>
            </select>
          </label>
          <label className={styles.label}>
            Zdroj
            <select
              className={styles.select}
              value={source}
              onChange={(e) => setSource(e.target.value as SourceKey | '')}
              data-testid="filter-source"
            >
              <option value="">Všechny zdroje</option>
              {Object.entries(SOURCES).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </form>
      </details>

      {error ? <p className={styles.error}>{error}</p> : null}
      {!loaded ? <p className={styles.meta}>Načítám…</p> : null}
      {loaded && shown.length === 0 ? (
        <p className={styles.lead}>Nic tu není. Zkus jiný filtr.</p>
      ) : null}
      <ul className={styles.list} data-testid="event-list" aria-live="polite">
        {shown.map((event) => (
          <li key={event.item.hash}>
            <Link
              to={`/app/kalendar/akce/${event.item.hash}`}
              className={`${styles.link} ${styles.pictureLink}`}
              data-testid="event-link"
            >
              <Cover
                className={styles.cover}
                media={event.body.media}
                place={event.body.place?.name}
                emoji={eventEmoji(event)}
                fillKey={event.source + event.body.title}
                caption={formatWhen(event.body.startsAt)}
              />
              <span className={styles.itemText}>
                <strong>{event.body.title}</strong>
                <span className={styles.meta}>
                  {formatWhen(event.body.startsAt)}
                  {event.body.place ? ` · ${event.body.place.name}` : ''}
                </span>
                <span className={styles.meta}>
                  {event.item.instanceName} · zdroj: {event.sourceName}
                </span>
              </span>
              <Tag tone={event.source === 'opendata' ? 'warn' : 'neutral'}>
                {SOURCES[event.source]}
              </Tag>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

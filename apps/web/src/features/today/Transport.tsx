import { Tag } from '@beroun/ui';
import { useMemo, useState } from 'react';
import { useDemoNow } from './clock';
import { useTransport } from './data';
import { stopNames, upcomingDepartures } from './transport';
import styles from './Today.module.css';

const DEFAULT_PREFIX = 'Beroun';

/** Next departures from a stop of Beroun. Delay only when live data exist. */
export function TransportCard() {
  const { timetable, live } = useTransport(DEFAULT_PREFIX);
  const now = useDemoNow(30_000);
  const [chosen, setChosen] = useState<string | null>(null);

  const names = useMemo(
    () => (timetable.state === 'ready' ? stopNames(timetable.data.stops) : []),
    [timetable],
  );
  const stop =
    chosen && names.includes(chosen)
      ? chosen
      : (names.find((n) => /nádraží/i.test(n)) ?? names[0] ?? null);
  const liveItems = useMemo(() => (live.state === 'ready' ? live.data.items : []), [live]);
  const departures = useMemo(
    () =>
      timetable.state === 'ready' && stop
        ? upcomingDepartures(timetable.data, stop, now, liveItems, 4)
        : [],
    [timetable, stop, now, liveItems],
  );

  if (timetable.state === 'loading') return <p className={styles.muted}>Načítám jízdní řády…</p>;
  if (timetable.state === 'missing') {
    return (
      <p className={styles.muted} data-testid="transport-missing">
        Jízdní řády tu zatím nejsou načtené. {timetable.message}
      </p>
    );
  }
  return (
    <div className={styles.stack} data-testid="transport">
      {names.length > 1 ? (
        <label className={styles.selectLabel}>
          Zastávka
          <select
            className={styles.select}
            value={stop ?? ''}
            onChange={(event) => setChosen(event.target.value)}
          >
            {names.map((n) => (
              <option key={n} value={n}>
                {n.replaceAll(',,', ', ')}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p className={styles.strong}>{stop?.replaceAll(',,', ', ')}</p>
      )}
      {departures.length === 0 ? (
        <p className={styles.muted}>Dnes odsud už nic nejede.</p>
      ) : (
        <ul className={styles.rows}>
          {departures.map((d) => (
            <li key={`${d.line}-${d.time}-${d.headsign}`} className={styles.departure}>
              <span className={styles.time}>{d.time}</span>
              <Tag tone={d.kind === 'train' ? 'accent' : 'neutral'}>{d.line}</Tag>
              <span className={styles.headsign}>{d.headsign}</span>
              {d.delayMinutes !== null ? (
                <Tag tone={d.delayMinutes > 0 ? 'warn' : 'success'}>
                  {d.delayMinutes > 0 ? `+${d.delayMinutes} min` : 'včas'}
                </Tag>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <p className={styles.source}>
        {live.state === 'ready'
          ? 'Zpoždění je z živých dat Golemio.'
          : 'Zpoždění teď nemáme, ukazuju jen jízdní řád.'}{' '}
        Zdroj:{' '}
        {timetable.source ? (
          <a href={timetable.source.url} target="_blank" rel="noreferrer noopener">
            {timetable.source.name}
          </a>
        ) : (
          'PID'
        )}
        {timetable.source?.license ? `, ${timetable.source.license}` : ''}
        {timetable.fetchedAt
          ? `, stav ${new Date(timetable.fetchedAt).toLocaleDateString('cs-CZ')}`
          : ''}
        .
      </p>
    </div>
  );
}

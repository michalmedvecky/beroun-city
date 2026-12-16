import { Tag } from '@beroun/ui';
import { useMemo } from 'react';
import { useDemoNow } from '../today/clock';
import { useTransport } from '../today/data';
import { stopNames, upcomingDepartures } from '../today/transport';
import { pick } from './data';
import { useT } from './i18n';
import type { GuidePlace } from './types';
import styles from './Guide.module.css';

/** Connection search page of the Czech timetable; the guide has no own connection search. */
const SEARCH_URL = 'https://www.idos.cz/';

/**
 * "How to get there": the text of the place, then departures from the nearest stop when
 * package 04 has imported the PID timetables, otherwise a link to a connection search.
 */
export function GetThere({ place }: { place: GuidePlace }) {
  const { t, lang } = useT();
  return (
    <div className={styles.stack} data-testid="get-there">
      <p>{pick(place.access, lang)}</p>
      {place.groups.includes('train') || place.kind === 'station' ? (
        <p className={styles.muted}>{t('fromPrague')}</p>
      ) : null}
      {place.station ? <Departures station={place.station} /> : null}
      <p>
        <a className={styles.link} href={SEARCH_URL} target="_blank" rel="noreferrer noopener">
          {t('searchConnection')} →
        </a>
        {place.station ? (
          <span className={styles.small}>
            {' '}
            ({lang === 'cs' ? 'zastávka' : 'stop'}: {place.station})
          </span>
        ) : null}
      </p>
    </div>
  );
}

function Departures({ station }: { station: string }) {
  const { t } = useT();
  const { timetable, live } = useTransport(station);
  const now = useDemoNow(60_000);
  const stop = useMemo(() => {
    if (timetable.state !== 'ready') return null;
    const names = stopNames(timetable.data.stops);
    return names.find((n) => n === station) ?? names.find((n) => n.startsWith(station)) ?? null;
  }, [timetable, station]);
  const departures = useMemo(
    () =>
      timetable.state === 'ready' && stop
        ? upcomingDepartures(
            timetable.data,
            stop,
            now,
            live.state === 'ready' ? live.data.items : [],
            4,
          )
        : [],
    [timetable, stop, now, live],
  );
  if (timetable.state === 'loading') return null;
  if (timetable.state === 'missing' || !stop) {
    return (
      <p className={styles.muted} data-testid="transport-missing">
        {t('noTimetable')}
      </p>
    );
  }
  return (
    <div className={styles.stack} data-testid="departures">
      <strong>
        {t('departures')} {stop.replaceAll(',,', ', ')}
      </strong>
      <ul className={styles.departures}>
        {departures.map((d) => (
          <li key={`${d.line}-${d.time}-${d.headsign}`}>
            <span className={styles.time}>{d.time}</span>
            <Tag>{d.line}</Tag>
            <span>{d.headsign}</span>
          </li>
        ))}
      </ul>
      {timetable.source ? (
        <span className={styles.small}>
          Zdroj / source:{' '}
          <a href={timetable.source.url} target="_blank" rel="noreferrer noopener">
            {timetable.source.name}
          </a>
          {timetable.source.license ? `, ${timetable.source.license}` : ''}
        </span>
      ) : null}
    </div>
  );
}

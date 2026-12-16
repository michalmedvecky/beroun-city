import { Link } from 'react-router';
import { useDemoNow } from '../today/clock';
import { useEvents } from '../calendar/data';
import { useChallenges } from '../badges/data';
import { featureByPath } from '../registry';
import { distanceKm, fold, pick } from './data';
import { useT } from './i18n';
import type { GuidePlace } from './types';
import styles from './Guide.module.css';

/** Events from the calendar of package 10 whose place is near, or names the municipality. */
export function NearbyEvents({ place }: { place: GuidePlace }) {
  const { t, lang } = useT();
  const { events } = useEvents();
  const now = useDemoNow(60_000);
  const mine = events
    .filter((e) => {
      const ends = Date.parse(e.body.endsAt ?? e.body.startsAt);
      if (Number.isNaN(ends) || ends < now - 3600_000) return false;
      const where = e.body.place;
      if (!where) return false;
      if (where.location) {
        const d = distanceKm(place.location, {
          lat: where.location.lat / 1e6,
          lon: where.location.lon / 1e6,
        });
        if (d <= 5) return true;
      }
      return fold(where.name).includes(fold(place.municipality));
    })
    .slice(0, 3);
  return (
    <div className={styles.stack} data-testid="nearby-events">
      {mine.length === 0 ? (
        <p className={styles.muted}>{t('noEvents')}</p>
      ) : (
        <ul className={styles.facts}>
          {mine.map((e) => (
            <li key={e.item.hash}>
              <strong>{e.body.title}</strong>
              <br />
              <span className={styles.small}>
                {new Date(e.body.startsAt).toLocaleDateString(lang === 'cs' ? 'cs-CZ' : 'en-GB', {
                  day: 'numeric',
                  month: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
                {e.body.place ? `, ${e.body.place.name}` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
      {featureByPath('kalendar') ? (
        <Link className={styles.link} to="/app/kalendar">
          {lang === 'cs' ? 'Celý kalendář' : 'Full calendar'} →
        </Link>
      ) : null}
    </div>
  );
}

/** A challenge of package 10 that names the place or its municipality, with a link to badges. */
export function BadgeSlot({ place }: { place: GuidePlace }) {
  const { t } = useT();
  const { byHash } = useChallenges();
  const needles = [fold(pick(place.name, 'cs')), fold(place.municipality)];
  const found = [...byHash.values()].filter((c) => {
    const text = fold(`${c.title} ${c.text}`);
    return needles.some((n) => n.length > 3 && text.includes(n));
  })[0];
  return (
    <div className={styles.stack} data-testid="badge-slot">
      {found ? (
        <>
          <strong>{found.title}</strong>
          <span className={styles.muted}>{found.badges.map((b) => b.title).join(', ')}</span>
        </>
      ) : (
        <p className={styles.muted}>{t('noBadge')}</p>
      )}
      {featureByPath('odznaky') ? (
        <Link className={styles.link} to="/app/odznaky">
          {t('openBadges')} →
        </Link>
      ) : null}
    </div>
  );
}

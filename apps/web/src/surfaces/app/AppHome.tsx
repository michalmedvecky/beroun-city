import { describeAudience, isAvailableTo } from '../../demo/audience';
import { useDemoState } from '../../demo/DemoState';
import { FEATURES } from '../../features/registry';
import { lazy, Suspense } from 'react';
import { Link } from 'react-router';
import styles from './AppSurface.module.css';

const TodayOverview = lazy(() =>
  import('../../features/today/TodayOverview').then((m) => ({ default: m.TodayOverview })),
);

/** App home: every registered feature, so nothing is out of reach. */
export function AppHome() {
  const { tier } = useDemoState();
  return (
    <>
      <Suspense fallback={<p className={styles.muted}>Načítám přehled…</p>}>
        <TodayOverview />
      </Suspense>
      <h1 className={styles.title}>Co tu najdeš</h1>
      <ul className={styles.tiles}>
        {FEATURES.map((feature) => {
          const available = isAvailableTo(feature.audience, tier);
          return (
            <li key={feature.id}>
              <Link
                to={`/app/${feature.path}`}
                className={styles.tile}
                aria-disabled={available ? undefined : true}
              >
                <span className={styles.tileIcon} aria-hidden="true">
                  {feature.icon}
                </span>
                <strong>{feature.title}</strong>
                <span className={styles.tileNote}>
                  {available ? 'Otevřít' : `Jen pro: ${describeAudience(feature.audience)}`}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}

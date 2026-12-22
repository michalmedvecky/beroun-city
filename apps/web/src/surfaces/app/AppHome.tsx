import { Card, Glyph, cx } from '@beroun/ui';
import { describeAudience, isAvailableTo } from '../../demo/audience';
import { useDemoState } from '../../demo/DemoState';
import { FEATURES } from '../../features/registry';
import type { FeatureDefinition } from '../../features/types';
import { lazy, Suspense } from 'react';
import { Link, useSearchParams } from 'react-router';
import { fillFor } from '../../visual/Cover';
import styles from './AppSurface.module.css';

const TodayOverview = lazy(() =>
  import('../../features/today/TodayOverview').then((m) => ({ default: m.TodayOverview })),
);

const PhotoStrip = lazy(() => import('../../features/guide/PhotoStrip'));

/**
 * Sections of the app home (package 14). A feature that is not listed here
 * lands in "Další", so a new feature is never out of reach.
 */
const SECTIONS: readonly { title: string; ids: readonly string[] }[] = [
  { title: 'Každý den', ids: ['today', 'alerts', 'defects', 'wallet', 'welcome'] },
  { title: 'Lidé kolem', ids: ['feed', 'market', 'messages', 'clubs', 'calendar', 'badges'] },
  { title: 'Město a ty', ids: ['office', 'voting', 'assistant', 'identity'] },
  {
    title: 'Jak demo funguje',
    ids: ['xray-overview', 'federation', 'trust', 'moderator', 'example'],
  },
];

function Tile({ feature, available }: { feature: FeatureDefinition; available: boolean }) {
  return (
    <li>
      <Link
        to={`/app/${feature.path}`}
        className={cx(styles.tile, styles[`fill${fillFor(feature.id)}`])}
        aria-disabled={available ? undefined : true}
      >
        <span className={styles.tileIcon} aria-hidden="true">
          <Glyph symbol={feature.icon} />
        </span>
        <strong>{feature.title}</strong>
        <span className={styles.tileNote}>
          {available ? 'Otevřít' : `Jen pro: ${describeAudience(feature.audience)}`}
        </span>
      </Link>
    </li>
  );
}

/** App home: every registered feature, grouped, so nothing is out of reach. */
export function AppHome() {
  const { tier } = useDemoState();
  const [params] = useSearchParams();
  const listed = new Set(SECTIONS.flatMap((section) => section.ids));
  const sections = [
    ...SECTIONS.map((section) => ({
      title: section.title,
      features: section.ids
        .map((id) => FEATURES.find((feature) => feature.id === id))
        .filter((feature): feature is FeatureDefinition => !!feature),
    })),
    { title: 'Další', features: FEATURES.filter((feature) => !listed.has(feature.id)) },
  ].filter((section) => section.features.length > 0);

  return (
    <>
      {params.get('reset') ? (
        <Card title="Demo začíná znovu" data-testid="reset-notice">
          <p className={styles.muted}>
            Přednášející vrátil demo do výchozího stavu. Nahoře si vyber roli a jdeme na to.
          </p>
        </Card>
      ) : null}
      <Suspense fallback={<p className={styles.muted}>Načítám přehled…</p>}>
        <TodayOverview />
      </Suspense>
      <Suspense fallback={null}>
        <PhotoStrip />
      </Suspense>
      <h1 className={styles.title}>Co tu najdeš</h1>
      {sections.map((section) => (
        <section key={section.title} aria-label={section.title}>
          <h2 className={styles.sectionTitle}>{section.title}</h2>
          <ul className={styles.tiles}>
            {section.features.map((feature) => (
              <Tile
                key={feature.id}
                feature={feature}
                available={isAvailableTo(feature.audience, tier)}
              />
            ))}
          </ul>
        </section>
      ))}
      <h2 className={styles.sectionTitle}>Další plochy</h2>
      <ul className={styles.tiles}>
        <li>
          <Link to="/pruvodce" className={cx(styles.tile, styles.fill6)}>
            <span className={styles.tileIcon} aria-hidden="true">
              <Glyph symbol="🧭" />
            </span>
            <strong>Průvodce okresem</strong>
            <span className={styles.tileNote}>Výlety a místa</span>
          </Link>
        </li>
        <li>
          <Link to="/" className={cx(styles.tile, styles.fill1)}>
            <span className={styles.tileIcon} aria-hidden="true">
              <Glyph symbol="🏛️" />
            </span>
            <strong>Web města</strong>
            <span className={styles.tileNote}>Nová tvář webu</span>
          </Link>
        </li>
        <li>
          <Link to="/displej" className={cx(styles.tile, styles.fill4)}>
            <span className={styles.tileIcon} aria-hidden="true">
              <Glyph symbol="📺" />
            </span>
            <strong>Displej</strong>
            <span className={styles.tileNote}>Co je na plátně</span>
          </Link>
        </li>
      </ul>
    </>
  );
}

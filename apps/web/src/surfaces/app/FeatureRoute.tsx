import { Card, useXRayScreen } from '@beroun/ui';
import { Suspense } from 'react';
import { Link } from 'react-router';
import { describeAudience, isAvailableTo } from '../../demo/audience';
import { useDemoState } from '../../demo/DemoState';
import type { FeatureDefinition } from '../../features/types';
import styles from './AppSurface.module.css';

/** Wraps a feature screen: x-ray description, access by tier, lazy loading. */
export function FeatureRoute({ feature }: { feature: FeatureDefinition }) {
  useXRayScreen(feature.xray);
  const { tier } = useDemoState();
  if (!isAvailableTo(feature.audience, tier)) {
    return (
      <Card title={feature.title}>
        <p className={styles.muted}>
          Tohle je jen pro: {describeAudience(feature.audience)}. Přepni se na jinou roli.
        </p>
      </Card>
    );
  }
  const Screen = feature.screen;
  return (
    <Suspense fallback={<p className={styles.muted}>Načítám…</p>}>
      <Screen />
    </Suspense>
  );
}

export function NotFound() {
  return (
    <Card title="Tady nic není">
      <p className={styles.muted}>
        Tahle stránka neexistuje. <Link to="/app">Zpátky na rozcestí</Link>
      </p>
    </Card>
  );
}

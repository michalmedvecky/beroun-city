import { XRayButton } from '@beroun/ui';
import { useEffect, useState } from 'react';
import { useDemoState } from '../../demo/DemoState';
import { instanceById } from '../../demo/instances';
import { AlertTakeover } from '../../features/today/alerts';
import { MedvedDisplayPanel } from '../../features/assistant/DisplayPanel';
import { SurfaceLayout } from '../../shell/SurfaceLayout';
import { displaySurfaceXRay } from '../../xray/surfaces';
import styles from './DisplaySurface.module.css';

function useClock(): string {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10_000);
    return () => clearInterval(timer);
  }, []);
  return now.toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
}

/** `/displej`: for the projector and shop windows. Live events come from package 14. */
export default function DisplaySurface() {
  const { instance } = useDemoState();
  const clock = useClock();
  return (
    <SurfaceLayout xray={displaySurfaceXRay}>
      <AlertTakeover />
      <main className={styles.display}>
        <div className={styles.top}>
          <h1 className={styles.place}>{instanceById(instance).name}</h1>
          <span className={styles.clock}>{clock}</span>
          <XRayButton />
        </div>
        <div className={styles.center}>
          <p className={styles.headline}>Displej</p>
          <p className={styles.sub}>Tady poběží živé dění z místnosti.</p>
          <MedvedDisplayPanel />
        </div>
      </main>
    </SurfaceLayout>
  );
}

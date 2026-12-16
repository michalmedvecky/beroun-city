import type { ReactNode } from 'react';
import styles from './DemoBanner.module.css';

/** The "neoficiální demo" strip. Every surface must show it. */
export function DemoBanner({ children }: { children?: ReactNode }) {
  return (
    <div className={styles.banner} data-testid="demo-banner">
      <span className={styles.text}>Neoficiální demo · není to web ani aplikace města Beroun</span>
      {children ? <div className={styles.extra}>{children}</div> : null}
    </div>
  );
}

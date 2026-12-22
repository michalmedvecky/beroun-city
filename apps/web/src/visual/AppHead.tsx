import type { ReactNode } from 'react';
import { useMood } from './mood';
import { Townscape, townscapeFrame, type TownscapeView } from './Townscape';
import styles from './AppHead.module.css';

/**
 * Head of an app screen: title on the sky of the time of day with a cut-out of
 * the drawing of Husovo náměstí, like the subpages of the web (PageHead).
 */
export function AppHead({
  children,
  lead,
  kicker,
  motif = 'gate',
  testId,
}: {
  children: ReactNode;
  lead?: ReactNode;
  kicker?: ReactNode;
  motif?: TownscapeView;
  testId?: string;
}) {
  const mood = useMood();
  return (
    <header className={styles.head} style={townscapeFrame(mood)} data-mood={mood}>
      <div className={styles.text}>
        {kicker ? <div className={styles.kicker}>{kicker}</div> : null}
        <h1 className={styles.title} data-testid={testId}>
          {children}
        </h1>
        {lead ? <p className={styles.lead}>{lead}</p> : null}
      </div>
      <Townscape className={styles.art} mood={mood} view={motif} />
    </header>
  );
}

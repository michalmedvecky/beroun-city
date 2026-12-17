import { RecordTypes, type BodyOf } from '@beroun/records';
import { Tag } from '@beroun/ui';
import { Link } from 'react-router';
import { useDemoState } from '../../demo/DemoState';
import { useSharedRecords } from './live';
import { useRealNow } from './clock';
import styles from './alerts.module.css';

export type AlertLevel = BodyOf<'alert'>['level'];

export interface ActiveAlert {
  hash: string;
  level: AlertLevel;
  title: string;
  text: string;
  area?: string;
  issuedAt: string;
  expiresAt: string | null;
  instanceName: string;
}

export const LEVEL_LABELS: Record<AlertLevel, string> = {
  info: 'Informace',
  warning: 'Pozor',
  danger: 'Nebezpečí',
};

const LEVEL_ORDER: Record<AlertLevel, number> = { danger: 0, warning: 1, info: 2 };

/** Crisis alerts of the chosen instance that have not ended. New ones arrive live. */
export function useActiveAlerts(): ActiveAlert[] {
  const { instance } = useDemoState();
  const { items } = useSharedRecords(RecordTypes.alert.type, instance, 50);
  const now = useRealNow(15_000);
  return items
    .filter((item) => !item.record.expiresAt || Date.parse(item.record.expiresAt) > now)
    .map((item) => {
      const body = item.record.body as BodyOf<'alert'>;
      return {
        hash: item.hash,
        level: body.level,
        title: body.title,
        text: body.text,
        area: body.area,
        issuedAt: item.record.createdAt,
        expiresAt: item.record.expiresAt,
        instanceName: item.instanceName,
      };
    })
    .sort(
      (a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || b.issuedAt.localeCompare(a.issuedAt),
    );
}

/**
 * At the top of the app, above everything: one line with the most serious crisis
 * alert that is valid now and the number of the others. The whole text is one tap
 * away. Danger and warning are announced to screen readers at once.
 */
export function AlertBanner() {
  const alerts = useActiveAlerts();
  const top = alerts[0];
  if (!top) return null;
  const more = alerts.length - 1;
  return (
    <section className={styles.banner} aria-label="Krizová upozornění" data-testid="alert-banner">
      {/* The live region wraps the link: a role on the link itself would hide that it is a link. */}
      <div role={top.level === 'info' ? 'status' : 'alert'}>
        <Link
          to="/app/upozorneni"
          className={`${styles.item} ${styles[top.level]}`}
          data-level={top.level}
        >
          <span className={styles.line}>
            <strong>{LEVEL_LABELS[top.level]}:</strong> {top.title}
          </span>
          {more > 0 ? (
            <>
              <span className={styles.more} aria-hidden="true">
                a {more} další
              </span>
              {/* Screen readers hear the other titles; sighted users open the list by a tap. */}
              <span className={styles.srOnly}>
                Další upozornění:{' '}
                {alerts
                  .slice(1, 4)
                  .map((a) => a.title)
                  .join('; ')}
              </span>
            </>
          ) : null}
        </Link>
      </div>
    </section>
  );
}

/**
 * For the display (package 14 mounts it): the most serious alert over the whole
 * screen. Information is not shown this way, only warning and danger.
 */
export function AlertTakeover({
  minLevel = 'warning',
  contained = false,
}: {
  minLevel?: 'warning' | 'danger';
  /** Covers only the nearest positioned parent, so the demo bar stays visible. */
  contained?: boolean;
} = {}) {
  const alert = useActiveAlerts().find((a) =>
    minLevel === 'danger' ? a.level === 'danger' : a.level !== 'info',
  );
  if (!alert) return null;
  return (
    <div
      className={`${styles.takeover} ${contained ? styles.contained : ''} ${styles[alert.level]}`}
      role="alert"
      data-testid="alert-takeover"
    >
      <p className={styles.takeoverLevel}>{LEVEL_LABELS[alert.level]}</p>
      <h2 className={styles.takeoverTitle}>{alert.title}</h2>
      <p className={styles.takeoverText}>{alert.text}</p>
      {alert.area ? <p className={styles.takeoverArea}>{alert.area}</p> : null}
    </div>
  );
}

export function AlertCard({ alert }: { alert: ActiveAlert }) {
  const until = alert.expiresAt
    ? new Date(alert.expiresAt).toLocaleString('cs-CZ', { dateStyle: 'short', timeStyle: 'short' })
    : null;
  return (
    <article className={`${styles.card} ${styles[alert.level]}`} data-level={alert.level}>
      <header className={styles.cardHead}>
        <Tag tone={alert.level === 'info' ? 'neutral' : 'warn'}>{LEVEL_LABELS[alert.level]}</Tag>
        {alert.area ? <span className={styles.area}>{alert.area}</span> : null}
      </header>
      <h3 className={styles.cardTitle}>{alert.title}</h3>
      <p className={styles.cardText}>{alert.text}</p>
      {until ? <p className={styles.until}>Platí do {until}</p> : null}
    </article>
  );
}

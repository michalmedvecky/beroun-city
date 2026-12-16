/** Small shared pieces of the market screens. */
import { Tag } from '@beroun/ui';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { TIER_LABELS, type Tier } from '../../demo/audience';
import { useNicknames, nameOf } from '../../identity/data';
import { QrCode } from '../identity/components';
import { exchangeWord, tenure, useTrust } from './data';
import styles from './market.module.css';

export function Back({ to = '/app/sousede', children = 'Zpátky na Sousedy' }) {
  return (
    <Link to={to} className={styles.back}>
      ← {children}
    </Link>
  );
}

export function ErrorLine({ error }: { error: string | null }) {
  return error ? (
    <p className={styles.error} role="alert" data-testid="error">
      {error}
    </p>
  ) : null;
}

/** Runs an async action with a busy flag and a Czech error message. */
export function useBusy() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run<T>(action: () => Promise<T>): Promise<T | undefined> {
    setBusy(true);
    setError(null);
    try {
      return await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Něco se nepovedlo.');
      return undefined;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, setError, run };
}

/** Name of an identity (its public nickname). */
export function useName(identity: string | null): string {
  const names = useNicknames(identity ? [identity] : []);
  return identity ? nameOf(names, identity) : '';
}

/**
 * Who is on the other side: tier, how long on the platform and how many
 * exchanges. Both sides see this before they agree on anything.
 */
export function TrustLine({
  identity,
  instance,
  refreshKey = 0,
}: {
  identity: string;
  instance: string;
  refreshKey?: number;
}) {
  const name = useName(identity);
  const trust = useTrust(identity, instance, refreshKey);
  return (
    <div className={styles.row} data-testid="trust-line">
      <strong>{name}</strong>
      {trust ? (
        <>
          <Tag tone={trust.tier === 'anonymous' ? 'neutral' : 'success'}>
            {TIER_LABELS[trust.tier as Tier] ?? trust.tier}
          </Tag>
          <span className={styles.meta}>
            {tenure(trust.since)} · {exchangeWord(trust.exchanges)}
            {trust.thanks ? ` · ${trust.thanks}× díky` : ''}
          </span>
        </>
      ) : (
        <span className={styles.meta}>zjišťuju…</span>
      )}
    </div>
  );
}

/** A QR code that stays black on white in every theme. */
export function Qr({ text, label, testId }: { text: string; label: string; testId?: string }) {
  return (
    <div className={styles.qrPay} data-testid={testId}>
      <QrCode text={text} label={label} />
    </div>
  );
}

export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className={styles.notice}>{children}</p>;
}

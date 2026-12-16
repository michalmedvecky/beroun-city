import { cx } from '@beroun/ui';
import { Link } from 'react-router';
import styles from './Logo.module.css';

/** Logo with a name. `compact` hides the name on the narrowest phones. */
export function Logo({ name, to, compact }: { name: string; to: string; compact?: boolean }) {
  return (
    <Link to={to} className={cx(styles.logo, compact && styles.compact)}>
      <img className={styles.mark} src="/icons/icon.svg" alt="" />
      <span className={styles.name}>{name}</span>
    </Link>
  );
}

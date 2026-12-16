import type { ReactNode } from 'react';
import styles from './Header.module.css';

export interface HeaderProps {
  title: ReactNode;
  /** Right-hand side: instance, role, theme, x-ray. */
  actions?: ReactNode;
}

/** Top bar of a surface ("hlavička"). */
export function Header({ title, actions }: HeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.title}>{title}</div>
      <span className={styles.spacer} />
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </header>
  );
}

import type { ComponentType, ReactNode } from 'react';
import styles from './BottomNav.module.css';
import { Glyph } from './Icon';

export interface BottomNavItem {
  id: string;
  label: string;
  icon: ReactNode;
  href: string;
  active: boolean;
}

export interface NavLinkProps {
  to: string;
  className?: string;
  'aria-current'?: 'page';
  children: ReactNode;
}

export interface BottomNavProps {
  items: BottomNavItem[];
  /** Router link component, so the UI package does not depend on a router. */
  linkComponent: ComponentType<NavLinkProps>;
  label?: string;
}

/** Bottom navigation bar ("spodní navigace"). */
export function BottomNav({
  items,
  linkComponent: Link,
  label = 'Hlavní navigace',
}: BottomNavProps) {
  return (
    <nav className={styles.nav} aria-label={label}>
      {items.map((item) => (
        <Link
          key={item.id}
          to={item.href}
          className={styles.item}
          aria-current={item.active ? 'page' : undefined}
        >
          <span className={styles.icon} aria-hidden="true">
            {typeof item.icon === 'string' ? <Glyph symbol={item.icon} /> : item.icon}
          </span>
          <span className={styles.label}>{item.label}</span>
        </Link>
      ))}
    </nav>
  );
}

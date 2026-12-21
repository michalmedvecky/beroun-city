import type { ButtonHTMLAttributes, ReactNode } from 'react';
import styles from './IconButton.module.css';
import { cx } from './cx';
import { Glyph } from './Icon';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Accessible name. Required because the button shows only an icon. */
  label: string;
  icon: ReactNode;
}

export function IconButton({ label, icon, className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      className={cx(styles.iconButton, className)}
      aria-label={label}
      title={label}
      {...rest}
    >
      <span aria-hidden="true" className={styles.glyph}>
        {typeof icon === 'string' ? <Glyph symbol={icon} /> : icon}
      </span>
    </button>
  );
}

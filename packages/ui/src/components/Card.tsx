import type { HTMLAttributes, ReactNode } from 'react';
import styles from './Card.module.css';
import { cx } from './cx';

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title?: ReactNode;
  as?: 'section' | 'article' | 'div';
}

export function Card({ title, as: Tag = 'section', className, children, ...rest }: CardProps) {
  return (
    <Tag className={cx(styles.card, className)} {...rest}>
      {title ? <h2 className={styles.title}>{title}</h2> : null}
      {children}
    </Tag>
  );
}

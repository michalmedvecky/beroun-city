import type { HTMLAttributes } from 'react';
import styles from './Tag.module.css';
import { cx } from './cx';

export type TagTone = 'neutral' | 'success' | 'warn' | 'accent';

/** Small inline marker ("štítek" in the UI). Not the moderation label record. */
export function Tag({
  tone = 'neutral',
  className,
  ...rest
}: HTMLAttributes<HTMLSpanElement> & { tone?: TagTone }) {
  return <span className={cx(styles.tag, styles[tone], className)} {...rest} />;
}

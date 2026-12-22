import { Icon } from '@beroun/ui';
import type { ReactNode } from 'react';
import styles from './EventTicket.module.css';

/** Big date of an event, like a page torn off a calendar. */
export function DateTile({ iso }: { iso: string }) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const month = d
    .toLocaleDateString('cs-CZ', { month: 'long', day: 'numeric' })
    .replace(/^\d+\.\s*/, '');
  return (
    <span className={styles.dateTile} aria-hidden="true">
      <small>{d.toLocaleDateString('cs-CZ', { weekday: 'long' })}</small>
      <strong>{d.getDate()}</strong>
      <small>{month}</small>
    </span>
  );
}

/** When and where of an event on one card: the date tile and the facts beside it. */
export function EventTicket({
  startsAt,
  when,
  where,
  children,
}: {
  startsAt: string;
  when: ReactNode;
  where?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={styles.ticket} data-testid="event-when">
      <DateTile iso={startsAt} />
      <dl className={styles.facts}>
        <div>
          <dt>
            <Icon name="calendar" /> Kdy
          </dt>
          <dd>{when}</dd>
        </div>
        {where ? (
          <div>
            <dt>
              <Icon name="pin" /> Kde
            </dt>
            <dd>{where}</dd>
          </div>
        ) : null}
        {children}
      </dl>
    </div>
  );
}

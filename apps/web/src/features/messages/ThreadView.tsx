import { Button } from '@beroun/ui';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { Message } from './data';
import { safeHref, type MessageCard } from './payload';
import styles from './messages.module.css';

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleString('cs-CZ', {
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** A card in a message: offer, QR payment, exact place. */
export function CardView({ card }: { card: MessageCard }) {
  const href = safeHref(card.href);
  const body = (
    <>
      <span className={styles.cardTitle}>
        {card.kind === 'offer'
          ? '🏷️ '
          : card.kind === 'payment'
            ? '💳 '
            : card.kind === 'place'
              ? '📍 '
              : ''}
        {card.title}
      </span>
      {card.text ? <span>{card.text}</span> : null}
      {card.amount ? <span>Částka: {card.amount}</span> : null}
      {card.qr ? <span className={styles.qr}>QR: {card.qr}</span> : null}
      {card.lat !== undefined && card.lon !== undefined ? (
        <span className={styles.meta}>
          Přesné místo: {card.lat.toFixed(5)}, {card.lon.toFixed(5)}
        </span>
      ) : null}
    </>
  );
  return href ? (
    <Link to={href} className={styles.card} data-testid="message-card">
      {body}
    </Link>
  ) : (
    <div className={styles.card} data-testid="message-card">
      {body}
    </div>
  );
}

export interface ThreadViewProps {
  messages: Message[];
  loaded: boolean;
  me: string | null;
  labelOf: (message: Message) => string;
  onSend: (text: string) => Promise<void>;
  /** Why the visitor cannot write (anonymous, closed case), or null. */
  blocked?: string | null;
  /** Text under the composer. */
  note?: ReactNode;
  /** Above the composer, e.g. actions. */
  extra?: ReactNode;
  emptyText?: string;
}

/** The messages of one conversation and the box to write a new one. Shared by chats and cases. */
export function ThreadView({
  messages,
  loaded,
  me,
  labelOf,
  onSend,
  blocked,
  note,
  extra,
  emptyText = 'Zatím tu nic není. Napiš první zprávu.',
}: ThreadViewProps) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLLIElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'nearest' });
  }, [messages.length]);

  async function submit() {
    const value = text.trim();
    if (!value) return;
    setBusy(true);
    setError(null);
    try {
      await onSend(value);
      setText('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Zprávu se nepovedlo poslat.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ul className={styles.thread} data-testid="thread" aria-live="polite" aria-label="Zprávy">
        {loaded && messages.length === 0 ? <li className={styles.meta}>{emptyText}</li> : null}
        {messages.map((message) => {
          const p = message.payload;
          if (p.t === 'system') {
            return (
              <li key={message.hash} className={`${styles.bubble} ${styles.system}`}>
                {p.text}
              </li>
            );
          }
          const mine = message.author === me && !message.actingFor;
          const mineOrg = message.author === me;
          return (
            <li
              key={message.hash}
              className={`${styles.bubble} ${mineOrg ? styles.mine : ''}`}
              data-testid="message"
            >
              <span className={styles.who}>
                {mine ? 'Ty' : labelOf(message)} · {formatTime(message.createdAt)}
              </span>
              {p.t === 'card' ? <CardView card={p.card} /> : null}
              {p.t === 'card' ? p.text ? <p className={styles.text}>{p.text}</p> : null : null}
              {p.t === 'text' ? <p className={styles.text}>{p.text}</p> : null}
            </li>
          );
        })}
        <li ref={end} aria-hidden="true" />
      </ul>
      {extra}
      <div className={styles.composer}>
        {blocked ? (
          <p className={styles.notice} role="status" data-testid="blocked">
            {blocked}
          </p>
        ) : (
          <>
            <label className={styles.label}>
              Napiš zprávu
              <textarea
                className={styles.textarea}
                value={text}
                onChange={(event) => setText(event.target.value)}
                data-testid="composer"
                maxLength={4000}
              />
            </label>
            {error ? (
              <p className={styles.error} role="alert" data-testid="error">
                {error}
              </p>
            ) : null}
            <Button
              variant="accent"
              block
              disabled={busy || !text.trim()}
              onClick={() => void submit()}
              data-testid="send"
            >
              Poslat
            </Button>
          </>
        )}
        {note ? <p className={styles.meta}>{note}</p> : null}
      </div>
    </>
  );
}

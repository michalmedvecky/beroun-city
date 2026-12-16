/**
 * What goes inside a message (`payload` of city.beroun.message.envelope).
 *
 * The record schema only says "text". The demo puts a small JSON object there
 * so a message can carry a card (offer, QR payment, exact place) and the
 * context the conversation was opened from. A payload that is not this JSON
 * (seeded demo messages) is shown as plain text.
 */

/** What a conversation hangs on: an offer, a club, a friend's profile. Shown above the messages. */
export interface MessageAbout {
  /** `offer`, `club`, `friend`, ... free text, English. */
  kind: string;
  /** Hash or id of the thing, when it has one. Conversations about different things are separate. */
  ref?: string;
  /** Shown to people. */
  title: string;
  /** Path in the app that opens the thing, e.g. `/app/trh/ca97...`. */
  href?: string;
}

/** A card in a message: an offer, a QR payment, an exact place. */
export interface MessageCard {
  /** `offer`, `payment`, `place`, or anything else the sender names. */
  kind: string;
  title: string;
  text?: string;
  /** Path in the app that opens the thing (only paths starting with /app are linked). */
  href?: string;
  /** Payment: the amount as people write it, e.g. `120 Kč`. */
  amount?: string;
  /** Payment: the text of the QR code (e.g. an SPD payment string). The card draws no QR itself. */
  qr?: string;
  /** Place: exact position in degrees. Only travels in the private message, never in a public record. */
  lat?: number;
  lon?: number;
}

export type MessagePayload =
  | { v: 1; t: 'text'; text: string; about?: MessageAbout; groupTitle?: string }
  | { v: 1; t: 'card'; card: MessageCard; text?: string; about?: MessageAbout; groupTitle?: string }
  | {
      v: 1;
      t: 'system';
      kind: 'medved-invited' | 'handoff' | 'assigned' | 'closed' | 'reopened';
      text: string;
    };

export function encodePayload(payload: MessagePayload): string {
  return JSON.stringify(payload);
}

export function decodePayload(raw: string): MessagePayload {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && (parsed as { v?: unknown }).v === 1) {
      const t = (parsed as { t?: unknown }).t;
      if (t === 'text' || t === 'card' || t === 'system') return parsed as MessagePayload;
    }
  } catch {
    // Not JSON: a plain text message.
  }
  return { v: 1, t: 'text', text: raw };
}

/** One line for lists: what the message says. */
export function previewOf(payload: MessagePayload): string {
  if (payload.t === 'text') return payload.text;
  if (payload.t === 'card')
    return `${payload.card.title}${payload.text ? `: ${payload.text}` : ''}`;
  return payload.text;
}

const MONTH = 30 * 24 * 3600;

/** "30 dnech", "5 sekundách": the lifetime of a message in words, for "mizí po ...". */
export function lifetimeWords(seconds: number): string {
  if (seconds >= MONTH) return '30 dnech';
  if (seconds >= 86400) return `${Math.round(seconds / 86400)} dnech`;
  if (seconds >= 3600) return `${Math.round(seconds / 3600)} hodinách`;
  if (seconds >= 60) return `${Math.round(seconds / 60)} minutách`;
  return `${Math.round(seconds)} sekundách`;
}

/** Only paths inside the app are linked from cards, nothing else. */
export function safeHref(href: string | undefined): string | null {
  return href && /^\/app(\/|$)/.test(href) ? href : null;
}

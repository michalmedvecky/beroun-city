/**
 * The seam to the conversations of package 07 (zprávy a úřad).
 *
 * "Napsat" opens a conversation tied to an offer; the owner can put a card
 * (QR payment, exact place) into it. Package 07 delivers the real thing. Until
 * it is merged, `stubBridge` below keeps the cards on this device and shows
 * them on a plain screen, so nothing is sent to anybody.
 *
 * Integration is a few lines: in package 07 call
 * `setConversationBridge({ integrated: true, openConversationAbout, insertCard })`
 * once at start-up with its own implementation.
 */
import type { Point } from '@beroun/records';

/** What the conversation is about: an offer and the person on the other side. */
export interface ConversationSubject {
  offer: string;
  offerTitle: string;
  /** The other person (for the owner: the one who wrote). */
  counterpart: string;
  counterpartName?: string;
  instance: string;
}

export type ConversationCard =
  | {
      type: 'payment';
      /** SPD string of a Czech QR payment. */
      spd: string;
      amountMinor?: number;
      note: string;
    }
  | { type: 'exactLocation'; point: Point; label: string };

export interface BridgeContext {
  navigate: (path: string) => void;
}

export interface ConversationBridge {
  /** False for the stub; package 07 sets true. */
  readonly integrated: boolean;
  /** Opens (or creates) the conversation about the offer. */
  openConversationAbout(subject: ConversationSubject, context: BridgeContext): void | Promise<void>;
  /** Puts a card into the conversation about the offer. */
  insertCard(
    subject: ConversationSubject,
    card: ConversationCard,
    context: BridgeContext,
  ): void | Promise<void>;
}

const STORAGE_KEY = 'beroun.market.stub-conversations';

export interface StubEntry {
  subject: ConversationSubject;
  card: ConversationCard;
  at: string;
}

export function stubPath(subject: ConversationSubject): string {
  return `/app/sousede/zprava/${subject.offer}/${encodeURIComponent(subject.counterpart)}`;
}

export function readStubCards(offer: string, counterpart: string): StubEntry[] {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as StubEntry[];
    return all.filter((e) => e.subject.offer === offer && e.subject.counterpart === counterpart);
  } catch {
    return [];
  }
}

export const stubBridge: ConversationBridge = {
  integrated: false,
  openConversationAbout(subject, context) {
    context.navigate(stubPath(subject));
  },
  insertCard(subject, card, context) {
    try {
      const all = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as StubEntry[];
      all.push({ subject, card, at: new Date().toISOString() });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(all.slice(-50)));
    } catch {
      // Private mode: the card is simply not kept.
    }
    context.navigate(stubPath(subject));
  },
};

let current: ConversationBridge = stubBridge;

export function setConversationBridge(bridge: ConversationBridge): void {
  current = bridge;
}

export function getConversationBridge(): ConversationBridge {
  return current;
}

/**
 * The interface of private messages for other packages (README.md in this folder).
 *
 *   const { open, openWithCard, sendCard } = useMessaging();
 *   const chat = await open({ with: [sellerId], about: { kind: 'offer', ref: hash, title: 'Vrtačka' } });
 *   navigate(chat.path);
 *   await sendCard(chat, { kind: 'payment', title: 'Platba', amount: '120 Kč', qr: '...' });
 */
import { useCallback, useMemo } from 'react';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import { messageExpiry, sha256Hex } from './data';
import { encodePayload, type MessageAbout, type MessageCard, type MessagePayload } from './payload';

export const MESSAGES_PATH = '/app/zpravy';

/** A conversation I can write into. */
export interface ConversationRef {
  id: string;
  /** The others (identities). Messages are addressed to them. */
  others: string[];
  /** Context from which it was opened. Goes into the first message. */
  about?: MessageAbout;
  groupTitle?: string;
  /** When set, messages are written for this institution (clerk answering a case). */
  actingFor?: string;
  /** Identity of Medvěd when he was invited: he is addressed too. */
  medved?: string | null;
}

export interface OpenedConversation extends ConversationRef {
  /** Path in the app that shows the conversation. */
  path: string;
}

export interface OpenArgs {
  /** Identities to talk to: one for a conversation of two, more for a group. */
  with: string[];
  about?: MessageAbout;
  groupTitle?: string;
}

/** Path of a conversation. The query only matters while the conversation has no message yet. */
export function conversationPath(ref: ConversationRef): string {
  const query = new URLSearchParams();
  if (ref.others.length) query.set('s', ref.others.join(','));
  if (ref.about) query.set('a', JSON.stringify(ref.about));
  if (ref.groupTitle) query.set('t', ref.groupTitle);
  const text = query.toString();
  return `${MESSAGES_PATH}/${encodeURIComponent(ref.id)}${text ? `?${text}` : ''}`;
}

export function readConversationParams(id: string, search: URLSearchParams): ConversationRef {
  let about: MessageAbout | undefined;
  try {
    const raw = search.get('a');
    if (raw) about = JSON.parse(raw) as MessageAbout;
  } catch {
    about = undefined;
  }
  return {
    id,
    others: (search.get('s') ?? '').split(',').filter(Boolean),
    ...(about ? { about } : {}),
    ...(search.get('t') ? { groupTitle: search.get('t') as string } : {}),
  };
}

export function useMessaging() {
  const { create } = useRecords();
  const { identity } = useIdentity();

  /** Sends a message into a conversation. Needs a visitor tier or higher (the server says it plainly). */
  const send = useCallback(
    async (ref: ConversationRef, payload: MessagePayload) => {
      const audience = [...new Set([...ref.others, ...(ref.medved ? [ref.medved] : [])])];
      return create(
        'messageEnvelope',
        { conversation: ref.id, encoding: 'plain', payload: encodePayload(payload) },
        {
          visibility: 'private',
          audience,
          ...(ref.actingFor ? { actingFor: ref.actingFor } : {}),
          ...(await messageExpiry()),
        },
      );
    },
    [create],
  );

  /** Opens (or finds) a conversation with people, optionally about a thing. Sends nothing yet. */
  const open = useCallback(
    async (args: OpenArgs): Promise<OpenedConversation> => {
      if (!identity) throw new Error('Nejdřív se načte tvoje identita, zkus to za chvíli.');
      const others = [...new Set(args.with)].filter((id) => id !== identity);
      if (!others.length) throw new Error('Nemám komu psát.');
      let id: string;
      if (others.length === 1) {
        const pair = [identity, others[0]].sort().join('|');
        id = `d-${(await sha256Hex(`${pair}|${args.about?.ref ?? ''}`)).slice(0, 24)}`;
      } else {
        const random = crypto.getRandomValues(new Uint8Array(8));
        id = `g-${[...random].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
      }
      const ref: ConversationRef = {
        id,
        others,
        ...(args.about ? { about: args.about } : {}),
        ...(args.groupTitle ? { groupTitle: args.groupTitle } : {}),
      };
      return { ...ref, path: conversationPath(ref) };
    },
    [identity],
  );

  /** Puts a card into a conversation (offer, QR payment, exact place). */
  const sendCard = useCallback(
    (ref: ConversationRef, card: MessageCard, text?: string) =>
      send(ref, {
        v: 1,
        t: 'card',
        card,
        ...(text ? { text } : {}),
        ...(ref.about ? { about: ref.about } : {}),
        ...(ref.groupTitle ? { groupTitle: ref.groupTitle } : {}),
      }),
    [send],
  );

  /** Opens a conversation and puts a card into it as the first message. */
  const openWithCard = useCallback(
    async (args: OpenArgs & { card: MessageCard; text?: string }) => {
      const chat = await open(args);
      await sendCard(chat, args.card, args.text);
      return chat;
    },
    [open, sendCard],
  );

  return useMemo(
    () => ({ open, send, sendCard, openWithCard }),
    [open, send, sendCard, openWithCard],
  );
}

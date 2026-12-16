/**
 * Connects the market's conversation seam to the private messages of package 07.
 * `useMessagingBridge()` is called once in MarketScreen; from then on "Napsat"
 * opens a real conversation about the offer and cards travel as private messages.
 */
import { fromPoint } from '@beroun/records';
import { useMemo } from 'react';
import { useMessaging } from '../messages/useMessaging';
import type { MessageAbout, MessageCard } from '../messages/payload';
import {
  setConversationBridge,
  type ConversationBridge,
  type ConversationCard,
  type ConversationSubject,
} from './conversation';

function aboutOf(subject: ConversationSubject): MessageAbout {
  return {
    kind: 'offer',
    ref: subject.offer,
    title: subject.offerTitle,
    href: `/app/sousede/nabidka/${subject.offer}`,
  };
}

function cardOf(card: ConversationCard): MessageCard {
  if (card.type === 'payment') {
    return {
      kind: 'payment',
      title: 'QR platba',
      text: card.note,
      qr: card.spd,
      ...(card.amountMinor !== undefined
        ? { amount: `${(card.amountMinor / 100).toLocaleString('cs-CZ')} Kč` }
        : {}),
    };
  }
  return {
    kind: 'place',
    title: 'Přesné místo',
    text: card.label,
    ...fromPoint(card.point),
  };
}

export function useMessagingBridge(): void {
  const { open, sendCard } = useMessaging();
  useMemo(() => {
    const bridge: ConversationBridge = {
      integrated: true,
      async openConversationAbout(subject, context) {
        const chat = await open({ with: [subject.counterpart], about: aboutOf(subject) });
        context.navigate(chat.path);
      },
      async insertCard(subject, card, context) {
        const chat = await open({ with: [subject.counterpart], about: aboutOf(subject) });
        await sendCard(chat, cardOf(card));
        context.navigate(chat.path);
      },
    };
    setConversationBridge(bridge);
  }, [open, sendCard]);
}

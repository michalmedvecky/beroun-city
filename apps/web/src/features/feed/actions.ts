/** Things a person does with a post: react, take back, delete, appeal, share. */
import { useCallback } from 'react';
import { useRecords } from '../../records/useRecords';
import { recordsClient } from '../../records/client';
import { useMessaging } from '../messages/useMessaging';
import type { BodyOf } from '@beroun/records';

export type ReactionValue = BodyOf<'reaction'>['value'];

export const REACTIONS: { value: ReactionValue; icon: string; label: string }[] = [
  { value: 'like', icon: '👍', label: 'Líbí se mi' },
  { value: 'heart', icon: '❤️', label: 'Mám to rád(a)' },
  { value: 'thanks', icon: '🙏', label: 'Díky' },
];

export function usePostActions() {
  const { create, instance } = useRecords();
  const { open, send } = useMessaging();

  const react = useCallback(
    (subject: string, value: ReactionValue) => create('reaction', { subject, value }),
    [create],
  );
  /** Takes a record of mine back at once (a reaction, a post, a story). */
  const retract = useCallback((subject: string) => create('retraction', { subject }), [create]);
  const appeal = useCallback(
    (label: string, text: string) => create('appeal', { label, text }),
    [create],
  );
  /**
   * "Poslat kámošům": one message per friend in the ordinary private
   * conversation with that friend (package 07). Not encrypted in the demo.
   */
  const share = useCallback(
    async (friends: readonly string[], _me: string, text: string) => {
      for (const friend of friends) {
        const chat = await open({ with: [friend] });
        await send(chat, { v: 1, t: 'text', text });
      }
    },
    [open, send],
  );
  return { react, retract, appeal, share, instance, client: recordsClient };
}

/** Things a person does with a post: react, take back, delete, appeal, share. */
import { useCallback } from 'react';
import { useRecords } from '../../records/useRecords';
import { recordsClient } from '../../records/client';
import type { BodyOf } from '@beroun/records';

export type ReactionValue = BodyOf<'reaction'>['value'];

export const REACTIONS: { value: ReactionValue; icon: string; label: string }[] = [
  { value: 'like', icon: '👍', label: 'Líbí se mi' },
  { value: 'heart', icon: '❤️', label: 'Mám to rád(a)' },
  { value: 'thanks', icon: '🙏', label: 'Díky' },
];

export function usePostActions() {
  const { create, instance } = useRecords();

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
   * "Poslat kámošům". Package 07 (messages) is not here yet, so this writes one
   * plain private message envelope per friend, readable by that friend only
   * (not encrypted). Package 07 can replace this function.
   */
  const share = useCallback(
    async (friends: readonly string[], me: string, text: string) => {
      for (const friend of friends) {
        const pair = [me, friend].sort().map((id) => id.slice(-8));
        await create(
          'messageEnvelope',
          { conversation: `deni-${pair.join('-')}`, encoding: 'plain', payload: text },
          { visibility: 'private', audience: [friend] },
        );
      }
    },
    [create],
  );
  return { react, retract, appeal, share, instance, client: recordsClient };
}

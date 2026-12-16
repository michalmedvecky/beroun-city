/** Small data hooks of the identity screens: nicknames, friends, institutions. */
import { RecordTypes } from '@beroun/records';
import { useCallback, useEffect, useRef, useState } from 'react';
import { recordsClient } from '../records/client';
import { prepareSlot, slotOf } from './store';
import type { ClientIdentity } from '@beroun/records/client';

const nicknames = new Map<string, string | null>();

/** Public nicknames of identities. Looked up once and kept. */
export function useNicknames(ids: readonly string[]): Record<string, string> {
  const [, bump] = useState(0);
  const key = ids.join(',');
  useEffect(() => {
    let active = true;
    const missing = ids.filter((id) => !nicknames.has(id));
    if (!missing.length) return;
    void Promise.all(
      missing.map(async (id) => {
        try {
          const page = await recordsClient.query({
            type: RecordTypes.identity.type,
            author: id,
            limit: 1,
          });
          nicknames.set(
            id,
            (page.items[0]?.record.body as { nickname?: string } | undefined)?.nickname ?? null,
          );
        } catch {
          nicknames.set(id, null);
        }
      }),
    ).then(() => active && bump((n) => n + 1));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const out: Record<string, string> = {};
  for (const id of ids) {
    const name = nicknames.get(id);
    if (name) out[id] = name;
  }
  return out;
}

export function nameOf(names: Record<string, string>, id: string): string {
  return names[id] ?? `${id.slice(0, 14)}…${id.slice(-4)}`;
}

export interface FriendshipState {
  /** Friends that count (both wrote the record; for children after approval). */
  friends: string[];
  /** Friendships that the other side wrote and I did not yet confirm. */
  incoming: string[];
  /** Friendships I wrote and the other side did not yet confirm. */
  outgoing: string[];
  loaded: boolean;
  reload: () => void;
}

/** My friendships, live. Re-reads whenever any friendship record arrives. */
async function fetchFriendship(me: string): Promise<Omit<FriendshipState, 'reload'>> {
  const type = RecordTypes.friendship.type;
  const [mine, theirs] = await Promise.all([
    recordsClient.query({ type, author: me, limit: 200 }),
    recordsClient.query({ type, subject: me, limit: 200 }),
  ]);
  const wrote = new Set(mine.items.map((i) => (i.record.body as { friend: string }).friend));
  const wroteToMe = new Set(theirs.items.map((i) => i.record.author));
  let counted: string[] = [...wrote].filter((id) => wroteToMe.has(id));
  try {
    const res = await fetch(`/api/identity/friends/${encodeURIComponent(me)}`, {
      credentials: 'same-origin',
    });
    if (res.ok) {
      counted = ((await res.json()) as { friends: { identity: string }[] }).friends.map(
        (f) => f.identity,
      );
    }
  } catch {
    // Without the server's view, the plain mutual list is shown.
  }
  return {
    friends: counted,
    incoming: [...wroteToMe].filter((id) => !wrote.has(id)),
    outgoing: [...wrote].filter((id) => !wroteToMe.has(id)),
    loaded: true,
  };
}

/** My friendships, live. Re-reads whenever any friendship record arrives. */
export function useFriendship(me: string | null): FriendshipState {
  const [state, setState] = useState<Omit<FriendshipState, 'reload'>>({
    friends: [],
    incoming: [],
    outgoing: [],
    loaded: false,
  });
  const [tick, setTick] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    if (!me) return;
    let active = true;
    fetchFriendship(me)
      .then((next) => active && setState(next))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [me, tick]);

  useEffect(() => {
    if (!me) return;
    return recordsClient.subscribe({ type: RecordTypes.friendship.type }, () => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(reload, 150);
    });
  }, [me, reload]);

  return { ...state, reload };
}

/** The identity of a character from the switcher, ready to sign (made and registered on demand). */
export function characterIdentity(roleId: string): Promise<ClientIdentity> {
  return prepareSlot(slotOf(roleId), roleId);
}

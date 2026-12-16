/**
 * Lived-in characters (package 14): after a character of the role switcher is
 * set up, the server lets friends of its double from the fictional world sign
 * their half of a friendship; this browser signs the other half with the
 * character's own key. Without the seed nothing happens.
 */
import { createSignedCode } from '@beroun/records';
import { RecordsClient, type ClientIdentity } from '@beroun/records/client';

const done = new Set<string>();

export async function settlePersona(
  who: ClientIdentity,
  persona: string,
  instance: string,
): Promise<number> {
  const key = `${who.identity}|${persona}`;
  if (done.has(key)) return 0;
  done.add(key);
  const token = await createSignedCode('session', { identity: who.identity }, who.signer, {
    ttlSeconds: 300,
  });
  const res = await fetch('/api/presentation/personas/settle', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Authorization: `Signed ${token}` },
    body: JSON.stringify({ persona }),
  });
  if (!res.ok) {
    done.delete(key);
    return 0;
  }
  const { friends } = (await res.json()) as { friends: { identity: string; code: string }[] };
  const client = new RecordsClient({ identity: async () => who });
  let added = 0;
  for (const friend of friends) {
    try {
      await client.create(
        'friendship',
        { friend: friend.identity, code: friend.code },
        { instance },
      );
      added++;
    } catch {
      // A friend that cannot be added (e.g. a parent's approval) is simply skipped.
    }
  }
  return added;
}

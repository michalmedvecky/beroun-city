/**
 * Makes a character of the role switcher feel lived-in ("zabydlení postav").
 *
 * A character picked in the role switcher is a new identity of this browser.
 * The fictional world of the seed has a double of each character with friends
 * and history. Here the friends of the double become friends of the new
 * identity too: each fictional friend signs their half of the friendship with
 * their own (public, made-up) key and hands over a friend code; the browser
 * signs the other half. One friend also sends a short welcome message.
 *
 * Nothing happens without the seed (no manifest), e.g. in browser tests.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  RecordTypes,
  createRecord,
  createSignedCode,
  signerFromSeed,
  type BodyOf,
  type RecordTypeKey,
  type Signer,
  type Visibility,
} from '@beroun/records';
import type { RecordService } from '../../records/index.js';
import { personSeed } from '../../../../../tools/seed/src/people.js';
import { friendsOf } from '../identity/state.js';
import { publicName } from './display.js';

interface ManifestIdentity {
  id: string;
  slug: string;
  instance: string;
  tier: string;
  ageGroup: string;
  persona?: string;
}

/** How many friends a character gets from its double. */
const MAX_FRIENDS = 5;

const WELCOME: Record<string, string> = {
  teenager: 'Čau! Jdeš v sobotu na skatepark? Bereme i Kubu.',
  parent: 'Ahoj, nezapomeň, že ve čtvrtek je třídní schůzka. Půjdeme spolu?',
  senior: 'Dobrý den, sousede, ta lavička u Plzeňky je zase rozbitá. Nahlásíte to?',
  tourist: 'Ahoj, jestli půjdeš na Velkou Ameriku, vezmi si boty do bláta.',
  clerk: 'Ahoj, v pondělí ráno porada odboru, posílám to jen pro jistotu.',
  coach: 'Trenére, v neděli máme zápas, můžu vzít ještě jednoho kluka?',
  business: 'Ahoj, máš zítra zase ty koláče? Vzala bych tři.',
};

function readManifest(records: RecordService): ManifestIdentity[] | null {
  const dir = records.config.dataDir;
  if (!dir) return null;
  const file = join(dir, 'seed', 'manifest.json');
  if (!existsSync(file)) return null;
  try {
    return (JSON.parse(readFileSync(file, 'utf8')) as { identities: ManifestIdentity[] })
      .identities;
  } catch {
    return null;
  }
}

async function signAsPerson<K extends RecordTypeKey>(
  records: RecordService,
  author: string,
  signer: Signer,
  typeKey: K,
  body: BodyOf<K>,
  options: { visibility?: Visibility; audience?: string[]; expiresAt?: string | null } = {},
) {
  const record = await createRecord(typeKey, body, {
    instance: 'beroun',
    author,
    signer,
    now: new Date(records.now()),
    ...options,
  });
  return records.ingest(record, { internal: true });
}

function wrote(records: RecordService, type: string, author: string, subject: string): boolean {
  return !!records.db.get<{ seq: number }>(
    `SELECT seq FROM records WHERE type = :type AND author = :author AND subject = :subject
       AND status = 'active' LIMIT 1`,
    { type, author, subject },
  );
}

export interface SettleResult {
  /** Friends whose half is signed; the browser signs its half with `code`. */
  friends: { identity: string; nickname: string; code: string }[];
}

export async function settlePersona(
  records: RecordService,
  identity: string,
  persona: string,
): Promise<SettleResult> {
  const people = readManifest(records);
  const double = people?.find((p) => p.persona === persona);
  if (!people || !double) return { friends: [] };
  const known = new Map(people.map((p) => [p.id, p]));
  const candidates = friendsOf(records, double.id)
    .map((id) => known.get(id))
    .filter(
      (p): p is ManifestIdentity =>
        !!p && p.instance === 'beroun' && p.tier !== 'anonymous' && p.ageGroup !== 'under13',
    )
    .sort((a, b) => a.slug.localeCompare(b.slug))
    .slice(0, MAX_FRIENDS);

  const result: SettleResult = { friends: [] };
  for (const friend of candidates) {
    const key = records.keyRow((await signerFromSeed(personSeed(friend.slug))).key);
    if (!key || key.revoked_at !== null || key.identity !== friend.id) continue;
    const signer = await signerFromSeed(personSeed(friend.slug));
    const code = await createSignedCode('friend', { identity: friend.id }, signer, {
      ttlSeconds: 600,
      now: new Date(records.now()),
    });
    if (!wrote(records, RecordTypes.friendship.type, friend.id, identity)) {
      await signAsPerson(
        records,
        friend.id,
        signer,
        'friendship',
        { friend: identity, code },
        {
          expiresAt: null,
        },
      );
    }
    if (!wrote(records, RecordTypes.friendship.type, identity, friend.id)) {
      result.friends.push({ identity: friend.id, nickname: publicName(records, friend.id), code });
    }
  }

  // One welcome message from the first friend, once.
  const first = candidates[0];
  const text = WELCOME[persona];
  if (first && text) {
    const conversation = `c-vitej-${first.slug}-${identity.slice(-12)}`;
    const sent = records.db.get<{ seq: number }>(
      'SELECT seq FROM records WHERE type = :type AND subject = :conversation LIMIT 1',
      { type: RecordTypes.messageEnvelope.type, conversation },
    );
    if (!sent) {
      await signAsPerson(
        records,
        first.id,
        await signerFromSeed(personSeed(first.slug)),
        'messageEnvelope',
        { conversation, encoding: 'plain', payload: text },
        { visibility: 'private', audience: [identity] },
      ).catch((error: unknown) => console.error('Uvítací zpráva postavě se nepovedla:', error));
    }
  }
  return result;
}

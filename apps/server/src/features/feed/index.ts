/**
 * Server part of package 05 (Dění), mounted at /api/feed.
 *
 * The feed is composed in the client from public records. The server adds only
 * what the client cannot read cheaply: who is whose friend, institutions with
 * their parent and the tier of authors. All of it comes from signed records.
 *
 * `GET /api/feed/context?instance=beroun&identity=did:demo:…` returns
 * `{ institutions, tiers, friends, friendsOfFriends }`. Friends are those that
 * count (for a child only the ones approved by the parent). The friendships
 * are public records anyway, so the endpoint needs no identity proof.
 */
import { RecordTypes } from '@beroun/records';
import { Hono } from 'hono';
import type { ServerContext } from '../registry.js';
import { effectiveFriends, friendsOf } from '../identity/index.js';
import { institutionsOf } from '../identity/state.js';

export { matchRule } from './moderation-stub.js';

export interface FeedContextResponse {
  institutions: { id: string; name: string; kind: string; parent: string | null }[];
  tiers: Record<string, string>;
  friends: string[];
  friendsOfFriends: { identity: string; via: string }[];
}

export function feedRoutes(ctx: ServerContext): Hono {
  const records = ctx.records;
  // Labels come from the moderator agent (package 12, features/moderator). Its word
  // list fallback is this stand-in's `matchRule`; FEED_MODERATION_STUB=false turns it off.

  const api = new Hono();
  api.get('/context', (c) => {
    const instance = c.req.query('instance') ?? 'beroun';
    const identity = c.req.query('identity');
    const institutions = institutionsOf(records, instance);
    const parentOf = (parentHash: string | undefined) =>
      institutions.find((i) => i.hash === parentHash || i.id === parentHash)?.id ?? null;

    const authors = records.db.all<{ author: string }>(
      `SELECT DISTINCT author FROM records WHERE type IN (:post, :story) AND instance = :instance
         AND status = 'active' AND json IS NOT NULL`,
      { post: RecordTypes.post.type, story: RecordTypes.story.type, instance },
    );
    const tiers: Record<string, string> = {};
    for (const { author } of authors) {
      if (author.startsWith('did:demo:org:') || author.startsWith('did:demo:agent:')) continue;
      tiers[author] = records.effectiveTier(author, instance).tier;
    }

    const friends = identity ? effectiveFriends(records, identity) : [];
    const known = new Set([...friends, identity ?? '']);
    const friendsOfFriends = new Map<string, string>();
    for (const friend of friends) {
      for (const other of friendsOf(records, friend)) {
        if (!known.has(other) && !friendsOfFriends.has(other)) friendsOfFriends.set(other, friend);
      }
    }
    const body: FeedContextResponse = {
      institutions: institutions.map((i) => ({
        id: i.id,
        name: i.body.name,
        kind: i.body.kind,
        parent: parentOf(i.body.parent),
      })),
      tiers,
      friends,
      friendsOfFriends: [...friendsOfFriends].map(([id, via]) => ({ identity: id, via })),
    };
    return c.json(body);
  });
  return api;
}

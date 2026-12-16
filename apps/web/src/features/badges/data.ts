import { RecordTypes, type BodyOf, type RecordItem } from '@beroun/records';
import { useMemo } from 'react';
import { peekCode } from '../../identity/codes';
import { bodyOf, useRecordList } from '../clubs/shared';

export type BadgeBody = BodyOf<'badge'>;
export type ChallengeBody = BodyOf<'challenge'>;

export interface OwnedBadge {
  item: RecordItem;
  body: BadgeBody;
  title: string;
}

/** Name of a badge: from the challenge, else from the signed code, else its id. */
export function badgeTitle(
  body: BadgeBody,
  challenges: Map<string, ChallengeBody> | undefined,
): string {
  const fromChallenge = body.challenge
    ? challenges?.get(body.challenge)?.badges.find((b) => b.id === body.badge)?.title
    : undefined;
  if (fromChallenge) return fromChallenge;
  const title = peekCode(body.code)?.data.title;
  return typeof title === 'string' ? title : body.badge;
}

/** Challenges of the town and of institutions, in every instance. */
export function useChallenges() {
  const list = useRecordList(
    { type: RecordTypes.challenge.type, instance: ['beroun', 'kralovy-dvur'], limit: 100 },
    { watch: [RecordTypes.challenge.type] },
  );
  const byHash = useMemo(
    () => new Map(list.items.map((item) => [item.hash, bodyOf<ChallengeBody>(item)])),
    [list.items],
  );
  return { ...list, byHash };
}

/** Badges of an identity that the reader may see (all of mine, the public ones of others). */
export function useBadgesOf(identity: string | null) {
  const challenges = useChallenges();
  const list = useRecordList(
    identity ? { type: RecordTypes.badge.type, author: identity, limit: 200 } : null,
    { watch: [RecordTypes.badge.type] },
  );
  const badges: OwnedBadge[] = useMemo(() => {
    const seen = new Set<string>();
    const out: OwnedBadge[] = [];
    // Newest first: the latest record for one badge is the one that counts.
    for (const item of list.items) {
      const body = bodyOf<BadgeBody>(item);
      const key = `${body.issuer}|${body.badge}|${body.challenge ?? ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ item, body, title: badgeTitle(body, challenges.byHash) });
    }
    return out;
  }, [list.items, challenges.byHash]);
  return { badges, challenges, reload: list.reload, loaded: list.loaded, error: list.error };
}

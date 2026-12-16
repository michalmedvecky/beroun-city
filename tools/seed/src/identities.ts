/**
 * Identities, tiers, memberships, recognition between the two instances and
 * friendships, all as records signed by the right keys.
 */
import { createSignedCode } from '@beroun/records';
import { DAY } from './time.js';
import type { Actor, World } from './world.js';

export async function seedIdentities(w: World): Promise<void> {
  // 1. Each person founds an identity with their first device key.
  for (const actor of w.actors.values()) {
    await w.person(
      actor.spec.slug,
      'identity',
      {
        nickname: actor.spec.nickname,
        realName: actor.spec.realName,
        showRealName: actor.spec.showRealName,
      },
      { at: w.agoBetween(40 * DAY, 120 * DAY), expiresAt: null },
    );
  }

  // 2. The two instances recognise each other (mutual recognition).
  for (const [from, to] of [
    ['beroun', 'kralovy-dvur'],
    ['kralovy-dvur', 'beroun'],
  ] as const) {
    await w.instance(
      from,
      'recognition',
      { instance: to, scopes: ['identity', 'witness'] },
      { at: w.ago(60 * DAY), expiresAt: null },
    );
  }

  // 3. Credentials (tiers). Anonymous people have none.
  for (const actor of w.actors.values()) {
    const { spec } = actor;
    if (spec.tier === 'anonymous') continue;
    const guardian = spec.guardian ? w.actor(spec.guardian) : undefined;
    await w.instance(
      spec.instance,
      'credential',
      {
        subject: actor.id,
        tier: spec.tier,
        ageGroup: spec.ageGroup,
        ...(guardian ? { guardian: guardian.id } : {}),
        method: guardian ? 'parent' : spec.tier === 'citizen' ? 'stateId' : 'bank',
      },
      { at: w.agoBetween(20 * DAY, 39 * DAY), expiresAt: null },
    );
  }

  // 4. Memberships.
  for (const actor of w.actors.values()) {
    for (const m of actor.spec.memberships) {
      const org = w.org(m.institution);
      await w.instance(
        org.spec.instance,
        'membership',
        {
          institution: org.id,
          member: actor.id,
          role: m.role,
          ...(m.title ? { title: m.title } : {}),
        },
        { at: w.agoBetween(10 * DAY, 19 * DAY), expiresAt: null },
      );
    }
  }
}

/** Friendships: both sides write a record, the code is the other person's signed friend code. */
export async function seedFriendships(w: World): Promise<Map<string, Set<string>>> {
  const graph = new Map<string, Set<string>>();
  const link = (a: string, b: string) => {
    if (a === b) return false;
    if (!graph.has(a)) graph.set(a, new Set());
    if (!graph.has(b)) graph.set(b, new Set());
    if (graph.get(a)?.has(b)) return false;
    graph.get(a)?.add(b);
    graph.get(b)?.add(a);
    return true;
  };

  const eligible = (instance: 'beroun' | 'kralovy-dvur') =>
    w
      .peopleIn(instance)
      .filter((a) => a.spec.tier !== 'anonymous' && a.spec.ageGroup !== 'under13');

  const pairs: [Actor, Actor][] = [];
  for (const instance of ['beroun', 'kralovy-dvur'] as const) {
    const people = eligible(instance);
    for (const actor of people) {
      const wanted = w.rng.int(2, 5);
      let tries = 0;
      while ((graph.get(actor.spec.slug)?.size ?? 0) < wanted && tries++ < 30) {
        const other = w.rng.pick(people);
        // Teenagers befriend teenagers and family, adults the rest.
        const young = (a: Actor) => a.spec.ageGroup === '13to15' || a.spec.ageGroup === '15to18';
        if (young(actor) !== young(other) && w.rng.chance(0.8)) continue;
        if (link(actor.spec.slug, other.spec.slug)) pairs.push([actor, other]);
      }
    }
  }
  // Personas know each other, so that every role has something to show.
  const persona = (id: string) => w.actor(id);
  for (const [a, b] of [
    ['parent', 'senior'],
    ['parent', 'coach'],
    ['parent', 'clerk'],
    ['teenager', 'cit-4'],
    ['senior', 'business'],
    ['coach', 'business'],
    ['clerk', 'business'],
  ] as const) {
    if (link(a, b)) pairs.push([persona(a), persona(b)]);
  }
  // A few cross-border friendships between Beroun and Králův Dvůr.
  for (const [a, b] of [
    ['cit-1', 'kd-7'],
    ['cit-2', 'kd-8'],
    ['senior', 'kd-9'],
    ['coach', 'kd-10'],
  ] as const) {
    if (link(a, b)) pairs.push([w.actor(a), w.actor(b)]);
  }

  for (const [a, b] of pairs) {
    const at = w.agoBetween(1 * DAY, 9 * DAY);
    for (const [from, to] of [
      [a, b],
      [b, a],
    ] as const) {
      const code = await createSignedCode('friend', { identity: to.id }, to.signer, {
        ttlSeconds: Math.ceil((w.t0 - at) / 1000) + 3600,
        now: new Date(at),
      });
      await w.person(
        from.spec.slug,
        'friendship',
        { friend: to.id, code },
        { at, expiresAt: null },
      );
    }
  }
  return graph;
}

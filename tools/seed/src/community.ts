/**
 * Spolky a kalendář, Výzvy a odznaky: clubs, events (also the made-up waste
 * collection), attendance, challenges and badges.
 */
import { createSignedCode } from '@beroun/records';
import { nearCentre } from './geo.js';
import { CHALLENGES, CLUB_DESCRIPTIONS, EVENTS, WASTE_STREETS } from './texts.js';
import { DAY, HOUR, MIN, pragueTime } from './time.js';
import type { InstanceId } from './people.js';
import type { Actor, World } from './world.js';

export interface EventRef {
  hash: string;
  at: number;
  startsAt: number;
  instance: InstanceId;
}

export async function seedCommunity(
  w: World,
  friends: ReadonlyMap<string, ReadonlySet<string>> = new Map(),
): Promise<{ events: EventRef[] }> {
  const events: EventRef[] = [];

  // Clubs: the public page of each club.
  for (const [slug, club] of Object.entries(CLUB_DESCRIPTIONS)) {
    const member = w.members(slug)[0];
    if (!member) continue;
    await w.person(
      member.spec.slug,
      'club',
      {
        institution: w.org(slug).id,
        description: club.text,
        recruiting: club.recruiting,
        roles: club.roles,
      },
      { at: w.agoBetween(5 * DAY, 20 * DAY), forOrg: slug, expiresAt: null },
    );
  }

  // Events.
  const planned: { at: number; run: () => Promise<void> }[] = [];
  for (const [i, event] of EVENTS.entries()) {
    const author = w.members(event.org)[0];
    if (!author) continue;
    const startsAt = pragueTime(w.t0, event.day, event.hour);
    const endsAt = startsAt + event.hours * HOUR;
    const instance = w.org(event.org).spec.instance;
    // Records exist for a few days before the event; today's morning events have already begun.
    const at = Math.min(w.t0 - w.rng.int(30, 6 * 24 * 60) * MIN, startsAt - MIN);
    const where = nearCentre(w.rng, instance, 700);
    planned.push({
      at,
      run: async () => {
        const hash = await w.person(
          author.spec.slug,
          'event',
          {
            title: event.title,
            text: event.text,
            startsAt: new Date(startsAt).toISOString(),
            endsAt: new Date(endsAt).toISOString(),
            place: { name: event.place, location: where },
            ...(event.audience ? { audience: [...event.audience] } : {}),
            ...(i % 5 === 0 ? { media: [w.image(i)] } : {}),
          },
          { at, forOrg: event.org },
        );
        events.push({ hash, at, startsAt, instance });
      },
    });
  }

  // Waste collection by streets: a made-up schedule, because there is no open data for it.
  const wasteTypes = ['Svoz plastů', 'Svoz směsného odpadu', 'Svoz bioodpadu', 'Svoz papíru'];
  const clerk = w.members('odbor-zivotniho-prostredi')[0];
  if (clerk) {
    for (let week = 0; week < 3; week++) {
      for (const [g, streets] of WASTE_STREETS.entries()) {
        const day = week * 7 + ((g + 1) % 7);
        const startsAt = pragueTime(w.t0, day, 6);
        const at = w.t0 - w.rng.int(3, 9) * 24 * HOUR;
        planned.push({
          at,
          run: async () => {
            const hash = await w.person(
              clerk.spec.slug,
              'event',
              {
                title: `${wasteTypes[g % wasteTypes.length]}: ${streets.join(', ')}`,
                text: 'Ukázkový harmonogram svozu, vymyšlený pro demo. Skutečný rozpis najdeš na webu města.',
                startsAt: new Date(startsAt).toISOString(),
                endsAt: new Date(startsAt + 4 * HOUR).toISOString(),
                place: { name: streets.join(', ') },
                audience: streets.map((street) => `ulice:${street}`),
              },
              { at, forOrg: 'odbor-zivotniho-prostredi' },
            );
            events.push({ hash, at, startsAt, instance: 'beroun' });
          },
        });
      }
    }
  }

  planned.sort((a, b) => a.at - b.at);
  for (const item of planned) await item.run();

  // Attendance: "jdu taky".
  const goers = (instance: InstanceId) => w.writers(instance);
  for (const event of events) {
    const pool = goers(event.instance);
    const count = w.rng.int(1, 8);
    for (const person of w.rng.sample(pool, count)) {
      const at = Math.min(event.at + Math.round(w.rng.next() * (w.t0 - event.at)), w.t0);
      await w.person(
        person.spec.slug,
        'attendance',
        { event: event.hash, status: w.rng.chance(0.9) ? 'going' : 'notGoing' },
        {
          at,
          instance: event.instance,
          // "Jdu taky" is private: only the friends at the time of the tap see it (package 10).
          visibility: 'private',
          audience: [...(friends.get(person.spec.slug) ?? [])].map((slug) => w.actor(slug).id),
        },
      );
    }
  }

  // Challenges and badges.
  const challengeRefs = new Map<
    string,
    { hash: string; issuer: Actor; org: string; badges: readonly (readonly [string, string])[] }
  >();
  for (const challenge of CHALLENGES) {
    const issuer = w.members(challenge.org)[0];
    if (!issuer) continue;
    const startsAt = w.t0 - w.rng.int(3, 20) * DAY;
    const hash = await w.person(
      issuer.spec.slug,
      'challenge',
      {
        title: challenge.title,
        text: challenge.text,
        badges: challenge.badges.map(([id, title]) => ({ id, title })),
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(w.t0 + 40 * DAY).toISOString(),
      },
      { at: Math.min(startsAt, w.t0), forOrg: challenge.org },
    );
    challengeRefs.set(challenge.title, {
      hash,
      issuer,
      org: w.org(challenge.org).id,
      badges: challenge.badges,
    });
  }
  const earners = w.peopleIn('beroun').filter((a) => a.spec.ageGroup !== 'under13');
  for (const person of earners) {
    if (!w.rng.chance(0.55)) continue;
    const challenge = w.rng.pick([...challengeRefs.values()]);
    const got = w.rng.sample(challenge.badges, w.rng.int(1, 3));
    for (const [id] of got) {
      const at = w.agoBetween(1 * HOUR, 12 * DAY);
      const code = await createSignedCode(
        'badge',
        // The badge comes from the organizing institution; one of its members signs the code.
        { issuer: challenge.org, badge: id, challenge: challenge.hash },
        challenge.issuer.signer,
        { ttlSeconds: Math.ceil((w.t0 - at) / 1000) + 3600, now: new Date(at) },
      );
      await w.person(
        person.spec.slug,
        'badge',
        {
          issuer: challenge.org,
          badge: id,
          challenge: challenge.hash,
          code,
          public: w.rng.chance(0.7),
        },
        { at, expiresAt: null },
      );
    }
  }
  return { events };
}

/**
 * Berounské hodiny and enrollments (record types of package 10, seeded by
 * package 14): offers of volunteer work, sign-ups, confirmed hours, one reward,
 * applications to clubs and a child's enrollment.
 */
import { DAY, HOUR } from './time.js';
import type { Actor, World } from './world.js';

const SHIFTS = [
  {
    org: 'odbor-zivotniho-prostredi',
    title: 'Úklid břehu Berounky u lávky',
    text: 'Pytle a rukavice dostaneš na místě. Ukázková nabídka pro demo.',
    place: 'lávka u nádraží',
    hours: 3,
    day: -5,
  },
  {
    org: 'knihovna',
    title: 'Naučíme seniory s mobilem',
    text: 'Hodina u stolu v čítárně, trpělivost je víc než znalosti. Ukázková nabídka pro demo.',
    place: 'knihovna, čítárna',
    hours: 2,
    day: -2,
  },
  {
    org: 'turisticky-oddil',
    title: 'Obnova značení na Děd',
    text: 'Barva a štětce jsou na nás. Ukázková nabídka pro demo.',
    place: 'rozcestí pod Dědem',
    hours: 4,
    day: 3,
  },
  {
    org: 'mkc',
    title: 'Pomoc na adventním koncertě',
    text: 'Šatna a uvádění. Ukázková nabídka pro demo.',
    place: 'MKC, velký sál',
    hours: 3,
    day: 6,
  },
] as const;

export async function seedHours(w: World): Promise<void> {
  const writers = w
    .writers('beroun')
    .filter((a) => a.spec.ageGroup === 'adult' || a.spec.ageGroup === '15to18');
  // Characters of the role switcher take part, so that their doubles have history.
  const volunteers: Actor[] = [
    ...['parent', 'senior', 'teenager'].map((slug) => w.actor(slug)),
    ...w.rng.sample(
      writers.filter((a) => !a.spec.persona),
      6,
    ),
  ];
  const earned = new Map<string, number>();

  for (const shift of SHIFTS) {
    const organizer = w.members(shift.org)[0];
    if (!organizer) continue;
    const org = w.org(shift.org);
    const startsAt = w.t0 + shift.day * DAY + 9 * HOUR;
    const postedAt = Math.min(startsAt, w.t0) - w.rng.int(3, 8) * DAY;
    const hash = await w.person(
      organizer.spec.slug,
      'volunteerShift',
      {
        title: shift.title,
        text: shift.text,
        startsAt: new Date(startsAt).toISOString(),
        hours: shift.hours,
        place: shift.place,
      },
      { at: postedAt, forOrg: shift.org },
    );
    const signedUp = w.rng.sample(
      volunteers.filter((v) => v.id !== organizer.id),
      w.rng.int(2, 4),
    );
    for (const volunteer of signedUp) {
      await w.person(
        volunteer.spec.slug,
        'attendance',
        { event: hash, status: 'going' },
        {
          at: postedAt + w.rng.int(1, 40) * HOUR,
          visibility: 'private',
          audience: [org.id],
        },
      );
    }
    // Past work: the organizer confirms the hours. Only now is it credit.
    if (startsAt + shift.hours * HOUR < w.t0) {
      for (const volunteer of signedUp) {
        await w.person(
          organizer.spec.slug,
          'hoursConfirmation',
          { shift: hash, volunteer: volunteer.id, hours: shift.hours },
          {
            at: Math.min(startsAt + (shift.hours + 2) * HOUR, w.t0),
            forOrg: shift.org,
            visibility: 'private',
            audience: [volunteer.id],
            expiresAt: null,
          },
        );
        earned.set(volunteer.spec.slug, (earned.get(volunteer.spec.slug) ?? 0) + shift.hours);
      }
    }
  }

  // One volunteer swaps hours for a reward (made up, naoko).
  const rich = [...earned.entries()].find(([, hours]) => hours >= 3);
  if (rich) {
    await w.person(
      rich[0],
      'rewardRedemption',
      { reward: 'muzeum', hours: 3, cardCode: 'BH-DEMO-0001' },
      { at: w.t0 - HOUR, visibility: 'private', expiresAt: null },
    );
  }

  // Enrollments: a parent enrolls a child into the youth football club, the club accepts.
  const club = w.org('sk-pokusny');
  const coach = w.members('sk-pokusny').find((a) => a.spec.persona === 'coach');
  const parent = w.actor('parent');
  const child = w.find('beroun', (s) => s.guardian === 'parent' && s.ageGroup === 'under13')[0];
  if (coach && child) {
    const at = w.t0 - 6 * DAY;
    await w.person(
      parent.spec.slug,
      'enrollment',
      { institution: club.id, applicant: parent.id, child: child.id, status: 'applied' },
      { at, visibility: 'private', audience: [club.id, child.id] },
    );
    await w.person(
      coach.spec.slug,
      'enrollment',
      {
        institution: club.id,
        applicant: parent.id,
        child: child.id,
        status: 'accepted',
        note: 'Vítej v oddíle, tréninky jsou v úterý a ve čtvrtek.',
      },
      {
        at: at + DAY,
        forOrg: 'sk-pokusny',
        visibility: 'private',
        audience: [parent.id, child.id],
      },
    );
  }
  // Two adults want to join the theatre club; the club has not decided yet.
  const theatre = w.org('divadlo-zkouska');
  const members = new Set(w.members('divadlo-zkouska').map((a) => a.id));
  for (const applicant of w.rng
    .sample(
      writers.filter((a) => a.spec.ageGroup === 'adult'),
      4,
    )
    .filter((a) => !members.has(a.id))
    .slice(0, 2)) {
    await w.person(
      applicant.spec.slug,
      'enrollment',
      {
        institution: theatre.id,
        applicant: applicant.id,
        status: 'applied',
        note: 'Rád(a) bych hrál(a), klidně i malou roli.',
      },
      { at: w.agoBetween(HOUR, 3 * DAY), visibility: 'private', audience: [theatre.id] },
    );
  }
}

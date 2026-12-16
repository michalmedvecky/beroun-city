/**
 * Package 10: clubs, calendar, badges and hours. Everything goes through the
 * real app (records API + feature routes), as a client would.
 */
import {
  createSignedCode,
  RecordTypes,
  type BodyOf,
  type RecordItem,
  type RecordTypeKey,
} from '@beroun/records';
import { describe, expect, it } from 'vitest';
import { ACCESS_COOKIE, accessToken } from '../access.js';
import { createApp } from '../app.js';
import { memoryRecordsConfig } from '../config.js';
import {
  grantTier,
  testInstitution,
  testPerson,
  testService,
  type TestPerson,
} from '../records/testing.js';

const accessCode = 'test-code';
const cookie = `${ACCESS_COOKIE}=${accessToken(accessCode)}`;

async function setup() {
  const { service, clock } = await testService();
  const app = createApp(
    { accessCode, port: 0, webDistDir: null, records: memoryRecordsConfig() },
    { records: service },
  );
  const call = async (path: string, who: TestPerson | null = null, init: RequestInit = {}) =>
    app.request(path, {
      ...init,
      headers: {
        Cookie: cookie,
        ...(who ? { Authorization: await who.auth() } : {}),
        ...(init.headers as Record<string, string>),
      },
    });
  async function send<K extends RecordTypeKey>(
    who: TestPerson,
    type: K,
    body: BodyOf<K>,
    options: Parameters<TestPerson['sign']>[2] = {},
  ) {
    const record = await who.sign(type, body, options);
    const res = await call('/api/records', null, {
      method: 'POST',
      body: JSON.stringify(record),
      headers: { 'Content-Type': 'application/json' },
    });
    const json = (await res.json()) as RecordItem & { message?: string };
    return { status: res.status, json, hash: json.hash };
  }
  async function read(who: TestPerson | null, query: string) {
    const res = await call(`/api/records?${query}`, who);
    return ((await res.json()) as { items: RecordItem[] }).items;
  }
  async function citizen(name: string) {
    const person = await testPerson(service, name);
    await grantTier(service, person.identity, 'citizen');
    return person;
  }
  async function friends(a: TestPerson, b: TestPerson) {
    for (const [from, to] of [
      [a, b],
      [b, a],
    ] as const) {
      const code = await createSignedCode('friend', { identity: from.identity }, from.signer, {
        ttlSeconds: 120,
        now: new Date(service.now()),
      });
      const res = await send(from, 'friendship', { friend: to.identity, code });
      expect(res.status).toBe(201);
    }
  }
  return { service, clock, app, call, send, read, citizen, friends };
}

const plusMs = (now: number, ms: number) => new Date(now + ms).toISOString();

describe('clubs: attendance and applications of children', () => {
  async function club() {
    const env = await setup();
    const trainer = await env.citizen('Trenér Test');
    const parent = await env.citizen('Rodič Test');
    const stranger = await env.citizen('Cizí Test');
    const child = await testPerson(env.service, 'Dítě Test');
    await env.service.signAs(
      { instance: 'beroun' },
      'credential',
      { subject: child.identity, tier: 'citizen', ageGroup: '15to18', guardian: parent.identity },
      { instance: 'beroun', expiresAt: null },
    );
    const clubId = await testInstitution(env.service, trainer.identity, {
      name: 'Test club',
      kind: 'club',
    });
    const training = await env.send(
      trainer,
      'event',
      {
        title: 'Trénink',
        startsAt: plusMs(env.service.now(), 3_600_000),
        audience: ['training'],
      },
      { actingFor: clubId },
    );
    expect(training.status).toBe(201);
    return { ...env, trainer, parent, stranger, child, clubId, trainingHash: training.hash };
  }

  it('lets the parent apply, the club accept, and shows it only to them', async () => {
    const c = await club();
    const apply = await c.send(
      c.parent,
      'enrollment',
      {
        institution: c.clubId,
        applicant: c.parent.identity,
        child: c.child.identity,
        status: 'applied',
      },
      { visibility: 'private', audience: [c.clubId] },
    );
    expect(apply.status).toBe(201);

    // The club sees the application, a stranger does not, neither with nor without signing.
    expect((await c.read(c.trainer, 'type=' + RecordTypes.enrollment.type)).length).toBe(1);
    expect(await c.read(c.stranger, 'type=' + RecordTypes.enrollment.type)).toHaveLength(0);
    expect(await c.read(null, 'type=' + RecordTypes.enrollment.type)).toHaveLength(0);
    expect((await c.call(`/api/records/${apply.hash}`, c.stranger)).status).toBe(404);

    const accept = await c.send(
      c.trainer,
      'enrollment',
      {
        institution: c.clubId,
        applicant: c.parent.identity,
        child: c.child.identity,
        status: 'accepted',
      },
      { visibility: 'private', actingFor: c.clubId, audience: [c.parent.identity] },
    );
    expect(accept.status).toBe(201);
    // The parent reads the decision.
    expect(await c.read(c.parent, 'type=' + RecordTypes.enrollment.type)).toHaveLength(2);

    // The roster is for members only.
    expect((await c.call(`/api/clubs/${c.clubId}/roster`, c.stranger)).status).toBe(403);
    const roster = (await (await c.call(`/api/clubs/${c.clubId}/roster`, c.trainer)).json()) as {
      participants: { participant: string }[];
    };
    expect(roster.participants.map((p) => p.participant)).toEqual([c.child.identity]);
  });

  it("refuses a stranger who applies for somebody else's child, and wrong deciders", async () => {
    const c = await club();
    const forged = await c.send(
      c.stranger,
      'enrollment',
      {
        institution: c.clubId,
        applicant: c.stranger.identity,
        child: c.child.identity,
        status: 'applied',
      },
      { visibility: 'private', audience: [c.clubId] },
    );
    expect(forged.status).toBe(403);
    const selfAccept = await c.send(
      c.parent,
      'enrollment',
      {
        institution: c.clubId,
        applicant: c.parent.identity,
        child: c.child.identity,
        status: 'accepted',
      },
      { visibility: 'private', audience: [c.clubId] },
    );
    expect(selfAccept.status).toBe(403);
    // A leak into the audience is refused.
    const leak = await c.send(
      c.parent,
      'enrollment',
      {
        institution: c.clubId,
        applicant: c.parent.identity,
        child: c.child.identity,
        status: 'applied',
      },
      { visibility: 'private', audience: [c.clubId, c.stranger.identity] },
    );
    expect(leak.status).toBe(403);
  });

  it('keeps attendance of a child invisible outside the club and the parent', async () => {
    const c = await club();
    await c.send(
      c.parent,
      'enrollment',
      {
        institution: c.clubId,
        applicant: c.parent.identity,
        child: c.child.identity,
        status: 'applied',
      },
      { visibility: 'private', audience: [c.clubId] },
    );
    await c.send(
      c.trainer,
      'enrollment',
      {
        institution: c.clubId,
        applicant: c.parent.identity,
        child: c.child.identity,
        status: 'accepted',
      },
      { visibility: 'private', actingFor: c.clubId, audience: [c.parent.identity] },
    );
    const present = await c.send(
      c.trainer,
      'attendance',
      { event: c.trainingHash, status: 'present', participant: c.child.identity },
      { visibility: 'private', actingFor: c.clubId, audience: [c.parent.identity] },
    );
    expect(present.status).toBe(201);
    const excused = await c.send(
      c.parent,
      'attendance',
      { event: c.trainingHash, status: 'excused', participant: c.child.identity },
      { visibility: 'private', audience: [c.clubId] },
    );
    expect(excused.status).toBe(201);

    const q = `type=${RecordTypes.attendance.type}`;
    expect(await c.read(c.trainer, q)).toHaveLength(2);
    expect(await c.read(c.parent, q)).toHaveLength(2);
    expect(await c.read(c.child, q)).toHaveLength(0); // the child is not in the audience
    for (const outsider of [c.stranger, null]) {
      expect(await c.read(outsider, q)).toHaveLength(0);
      expect(await c.read(outsider, `${q}&subject=${c.trainingHash}`)).toHaveLength(0);
      expect(await c.read(outsider, `${q}&author=${c.trainer.identity}`)).toHaveLength(0);
      expect(await c.read(outsider, `${q}&actingFor=${c.clubId}`)).toHaveLength(0);
      expect((await c.call(`/api/records/${present.hash}`, outsider)).status).toBe(404);
      expect((await c.call(`/api/records/${excused.hash}`, outsider)).status).toBe(404);
    }
  });

  it('refuses public attendance, attendance by a stranger and a leaking audience', async () => {
    const c = await club();
    const body = {
      event: c.trainingHash,
      status: 'present',
      participant: c.child.identity,
    } as const;
    expect((await c.send(c.stranger, 'attendance', body)).status).toBe(403);
    expect(
      (await c.send(c.trainer, 'attendance', body, { actingFor: c.clubId, visibility: 'public' }))
        .status,
    ).toBe(403);
    // The child is not accepted and not a member.
    expect(
      (
        await c.send(c.trainer, 'attendance', body, {
          actingFor: c.clubId,
          visibility: 'private',
          audience: [c.parent.identity],
        })
      ).status,
    ).toBe(403);
  });
});

describe('calendar: going', () => {
  it('shows friends who go by name and everybody else as a number', async () => {
    const env = await setup();
    const [me, friend, other, other2] = [
      await env.citizen('Já'),
      await env.citizen('Kámoš'),
      await env.citizen('Cizí 1'),
      await env.citizen('Cizí 2'),
    ] as [TestPerson, TestPerson, TestPerson, TestPerson];
    await env.friends(me, friend);
    const event = await env.send(other, 'event', {
      title: 'Trhy',
      startsAt: plusMs(env.service.now(), 3_600_000),
    });
    const going = (who: TestPerson, audience: string[]) =>
      env.send(
        who,
        'attendance',
        { event: event.hash, status: 'going' },
        { visibility: 'private', audience },
      );
    expect((await going(friend, [me.identity])).status).toBe(201);
    expect((await going(other, [])).status).toBe(201);
    expect((await going(other2, [])).status).toBe(201);
    // Not friends: the audience is refused.
    expect((await going(other2, [me.identity])).status).toBe(403);
    // Public is refused.
    expect(
      (
        await env.send(
          other2,
          'attendance',
          { event: event.hash, status: 'going' },
          { visibility: 'public' },
        )
      ).status,
    ).toBe(403);

    const view = (await (
      await env.call(`/api/calendar/events/${event.hash}/going`, me)
    ).json()) as {
      friends: { identity: string }[];
      others: number;
      me: boolean;
    };
    expect(view.friends.map((f) => f.identity)).toEqual([friend.identity]);
    expect(view.others).toBe(2);
    expect(view.me).toBe(false);

    // A stranger gets numbers only; the records stay private.
    const stranger = (await (
      await env.call(`/api/calendar/events/${event.hash}/going`, other2)
    ).json()) as { friends: unknown[]; others: number };
    expect(stranger.friends).toHaveLength(0);
    expect(stranger.others).toBe(2);
    expect(
      await env.read(me, `type=${RecordTypes.attendance.type}&subject=${event.hash}`),
    ).toHaveLength(1);
  });

  it('lets only those who went add photos to the album', async () => {
    const env = await setup();
    const a = await env.citizen('Šel');
    const b = await env.citizen('Nešel');
    const event = await env.send(a, 'event', {
      title: 'Trhy',
      startsAt: plusMs(env.service.now(), 3_600_000),
    });
    await env.send(
      a,
      'attendance',
      { event: event.hash, status: 'going' },
      { visibility: 'private' },
    );
    const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
    const uploaded = await env.call('/api/files', a, {
      method: 'POST',
      body: png,
      headers: { 'Content-Type': 'image/png' },
    });
    expect(uploaded.status).toBe(201);
    const file = (await uploaded.json()) as { hash: string; mimeType: string; size: number };
    const media = [{ hash: file.hash, mimeType: file.mimeType, size: file.size }];
    const post = (who: TestPerson) =>
      env.send(who, 'post', { text: 'Fotky', context: `album:${event.hash}`, media });
    const refused = await post(b);
    expect(refused.status).toBe(403);
    expect(refused.json.message).toContain('šli');
    const allowed = await post(a);
    expect(allowed.status).toBe(201);
  });
});

describe('badges', () => {
  async function badges() {
    const env = await setup();
    const organizer = await env.citizen('Pořadatel');
    const guest = await testPerson(env.service, 'Host'); // anonymous
    const orgId = await testInstitution(env.service, organizer.identity, {
      name: 'Test odbor',
      kind: 'department',
    });
    const challenge = await env.send(
      organizer,
      'challenge',
      { title: 'Vyhlídky', text: 'Najdi je.', badges: [{ id: 'hora', title: 'Hora' }] },
      { actingFor: orgId },
    );
    expect(challenge.status).toBe(201);
    const code = (
      signer = organizer.signer,
      data: Record<string, unknown> = { issuer: orgId, badge: 'hora', challenge: challenge.hash },
      ageMs = 0,
    ) =>
      createSignedCode('badge', data, signer, {
        ttlSeconds: 30,
        now: new Date(env.service.now() - ageMs),
      });
    const collect = async (who: TestPerson, c: string, extra: Partial<BodyOf<'badge'>> = {}) =>
      env.send(
        who,
        'badge',
        { issuer: orgId, badge: 'hora', challenge: challenge.hash, code: c, ...extra },
        { visibility: 'private' },
      );
    return { ...env, organizer, guest, orgId, challenge, code, collect };
  }

  it('gives a badge for a fresh signed code, also to an anonymous identity, who keeps it after verification', async () => {
    const b = await badges();
    const got = await b.collect(b.guest, await b.code());
    expect(got.status).toBe(201);
    await grantTier(b.service, b.guest.identity, 'citizen');
    const mine = await b.read(b.guest, `type=${RecordTypes.badge.type}&author=${b.guest.identity}`);
    expect(mine).toHaveLength(1);
    expect(b.service.effectiveTier(b.guest.identity, 'beroun').tier).toBe('citizen');
  });

  it("refuses a minute old code, a forged code, somebody else's personal code and your own", async () => {
    const b = await badges();
    const old = await b.collect(b.guest, await b.code(undefined, undefined, 61_000));
    expect(old.status).toBe(403);
    expect(old.json.message).toMatch(/vypršela/);
    // Still valid within its 30 s (plus the small tolerance).
    expect((await b.collect(b.guest, await b.code(undefined, undefined, 20_000))).status).toBe(201);

    const forger = await b.citizen('Padělatel');
    const other = await testPerson(b.service, 'Jiný');
    const forged = await b.collect(other, await b.code(forger.signer));
    expect(forged.status).toBe(403);
    expect(forged.json.message).toMatch(/podvržený/);

    const third = await testPerson(b.service, 'Třetí');
    const personal = await b.code(undefined, {
      issuer: b.orgId,
      badge: 'hora',
      challenge: b.challenge.hash,
      to: other.identity,
    });
    expect((await b.collect(third, personal)).status).toBe(403);
    expect((await b.collect(other, personal)).status).toBe(201);

    // The organizer cannot award themselves.
    expect((await b.collect(b.organizer, await b.code())).status).toBe(403);
    // A code for another badge does not fit.
    expect(
      (
        await b.collect(
          third,
          await b.code(undefined, { issuer: b.orgId, badge: 'jina', challenge: b.challenge.hash }),
        )
      ).status,
    ).toBe(403);
  });

  it('refuses a duplicate badge but lets you change what is public with the same proof', async () => {
    const b = await badges();
    const code = await b.code();
    expect((await b.collect(b.guest, code, { public: false })).status).toBe(201);
    b.clock.advance(1_000);
    expect((await b.collect(b.guest, await b.code())).status).toBe(403);
    b.clock.advance(10 * 60_000);
    // The old proof is long expired, but it is the same code: only the visibility changes.
    const shown = await b.send(
      b.guest,
      'badge',
      { issuer: b.orgId, badge: 'hora', challenge: b.challenge.hash, code, public: true },
      { visibility: 'public' },
    );
    expect(shown.status).toBe(201);
    expect(await b.read(null, `type=${RecordTypes.badge.type}`)).toHaveLength(1);
  });

  it('counts groups only, never individuals', async () => {
    const b = await badges();
    const club = await testInstitution(b.service, b.guest.identity, { name: 'Tým', kind: 'club' });
    await b.collect(b.guest, await b.code());
    const res = await b.call(`/api/badges/leaderboard?challenge=${b.challenge.hash}`);
    const json = (await res.json()) as { groups: Record<string, unknown>[] };
    expect(json.groups.find((g) => g.id === club)).toMatchObject({ badges: 1, members: 1 });
    expect(JSON.stringify(json)).not.toContain(b.guest.identity);
  });
});

describe('Berounské hodiny', () => {
  it('makes credit only after the organizer confirms, and only once', async () => {
    const env = await setup();
    const organizer = await env.citizen('Pořadatel');
    const volunteer = await env.citizen('Dobrovolník');
    const slacker = await env.citizen('Bez přihlášky');
    const orgId = await testInstitution(env.service, organizer.identity, {
      name: 'Odbor ŽP',
      kind: 'department',
    });
    const shift = await env.send(
      organizer,
      'volunteerShift',
      { title: 'Úklid', startsAt: plusMs(env.service.now(), -3_600_000), hours: 3 },
      { actingFor: orgId },
    );
    expect(shift.status).toBe(201);
    const redeem = (who: TestPerson, reward = 'muzeum', hours = 3) =>
      env.send(
        who,
        'rewardRedemption',
        { reward, hours, cardCode: 'BH-AB12-CD34' },
        { visibility: 'private' },
      );

    // The organizer sees who signed up, others do not.
    expect(
      (
        await env.send(
          volunteer,
          'attendance',
          { event: shift.hash, status: 'going' },
          { visibility: 'private', audience: [orgId] },
        )
      ).status,
    ).toBe(201);
    expect(
      await env.read(organizer, `type=${RecordTypes.attendance.type}&subject=${shift.hash}`),
    ).toHaveLength(1);
    expect(
      await env.read(slacker, `type=${RecordTypes.attendance.type}&subject=${shift.hash}`),
    ).toHaveLength(0);
    // Signing up is not credit.
    const none = await redeem(volunteer);
    expect(none.status).toBe(403);
    expect(none.json.message).toMatch(/chybí hodiny/);

    // The volunteer cannot confirm themselves, a stranger's confirmation is refused.
    const confirm = (who: TestPerson, person: TestPerson, hours = 3, acting = orgId) =>
      env.send(
        who,
        'hoursConfirmation',
        { shift: shift.hash, volunteer: person.identity, hours },
        { actingFor: acting, visibility: 'private', audience: [person.identity] },
      );
    expect((await confirm(volunteer, volunteer)).status).toBe(403);
    expect((await confirm(organizer, slacker)).status).toBe(403); // never signed up
    expect((await confirm(organizer, volunteer, 5)).status).toBe(403); // more than the shift
    expect((await confirm(organizer, volunteer)).status).toBe(201);
    env.clock.advance(1_000);
    expect((await confirm(organizer, volunteer)).status).toBe(403); // once

    const ok = await redeem(volunteer);
    expect(ok.status).toBe(201);
    env.clock.advance(1_000);
    expect((await redeem(volunteer)).status).toBe(403); // spent
    // The confirmation is private to the volunteer and the organizer.
    expect(await env.read(slacker, `type=${RecordTypes.hoursConfirmation.type}`)).toHaveLength(0);
    expect(await env.read(volunteer, `type=${RecordTypes.hoursConfirmation.type}`)).toHaveLength(1);
  });
});

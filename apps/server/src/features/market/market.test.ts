import {
  RecordTypes,
  toCoarseArea,
  toPoint,
  type BodyOf,
  type RecordTypeKey,
} from '@beroun/records';
import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { memoryRecordsConfig } from '../../config.js';
import {
  grantTier,
  testInstitution,
  testPerson,
  testService,
  type TestPerson,
} from '../../records/testing.js';
import { marketRoutes } from './index.js';

const HOUR = 3_600_000;
const area = toCoarseArea(toPoint(49.9639, 14.072));

async function setup() {
  const { service, clock } = await testService();
  const ctx = {
    config: { accessCode: 'x', port: 0, webDistDir: null, records: memoryRecordsConfig() },
    records: service,
  };
  const app = new Hono().route('/api/market', marketRoutes(ctx));
  const iso = (offsetMs: number) => new Date(service.now() + offsetMs).toISOString();

  async function person(name: string, tier: 'visitor' | 'resident' | 'citizen' = 'citizen') {
    const p = await testPerson(service, name);
    await grantTier(service, p.identity, tier);
    return p;
  }
  async function send<K extends RecordTypeKey>(
    p: TestPerson,
    typeKey: K,
    body: BodyOf<K>,
    options?: Parameters<TestPerson['sign']>[2],
  ): Promise<{ ok: boolean; message: string; hash?: string }> {
    try {
      const { item } = await service.ingest(await p.sign(typeKey, body, options));
      return { ok: true, message: '', hash: item.hash };
    } catch (error) {
      return { ok: false, message: (error as Error).message };
    }
  }
  const offer = (
    p: TestPerson,
    body: Partial<BodyOf<'offer'>> = {},
    options: Parameters<TestPerson['sign']>[2] = {},
  ) =>
    send(
      p,
      'offer',
      {
        kind: 'lend',
        title: 'Vrtačka',
        area,
        exactLocationSharing: 'onRequest',
        ...body,
      },
      options,
    );
  const reserve = (p: TestPerson, to: TestPerson, offerHash: string, from = 1, length = 2) =>
    send(
      p,
      'reservation',
      { offer: offerHash, window: { from: iso(from * HOUR), to: iso((from + length) * HOUR) } },
      { visibility: 'private', audience: [to.identity] },
    );
  const permit = (owner: TestPerson, holder: TestPerson, offerHash: string, from = 1, length = 2) =>
    send(
      owner,
      'permit',
      {
        offer: offerHash,
        holder: holder.identity,
        window: { from: iso(from * HOUR), to: iso((from + length) * HOUR) },
      },
      { visibility: 'private', audience: [holder.identity] },
    );
  return { service, clock, app, iso, person, send, offer, reserve, permit };
}

describe('market rules: offers', () => {
  it('accepts a normal offer and a business offer under its name', async () => {
    const env = await setup();
    const owner = await env.person('Soused');
    expect((await env.offer(owner)).ok).toBe(true);
    const shop = await env.person('Pekař');
    const institution = await testInstitution(env.service, shop.identity, {
      name: 'Pekárna (ukázková)',
      kind: 'business',
    });
    const sale = await env.send(
      shop,
      'offer',
      { kind: 'sell', title: 'Koláče 2 za 1', area, exactLocationSharing: 'onRequest' },
      { actingFor: institution },
    );
    expect(sale.ok).toBe(true);
  });

  it('a business account cannot put an offer into the bazaar', async () => {
    const env = await setup();
    const shop = await env.person('Pekař');
    const institution = await testInstitution(env.service, shop.identity, {
      name: 'Pekárna (ukázková)',
      kind: 'business',
    });
    const lend = await env.offer(shop, { kind: 'lend' }, { actingFor: institution });
    expect(lend.ok).toBe(false);
    expect(lend.message).toMatch(/Bazar je jen pro lidi/);
    const club = await testInstitution(env.service, shop.identity, {
      name: 'Spolek (ukázkový)',
      kind: 'club',
    });
    const fromClub = await env.offer(shop, { kind: 'sell' }, { actingFor: club });
    expect(fromClub.ok).toBe(false);
  });

  it('rules of a charger belong only to charging; a series needs own offer', async () => {
    const env = await setup();
    const a = await env.person('A');
    const b = await env.person('B');
    const wrong = await env.offer(a, { charger: { who: 'everyone', pricePerKwh: 700 } });
    expect(wrong.ok).toBe(false);
    const first = await env.offer(a, { kind: 'parking', title: 'Stání' });
    expect((await env.offer(b, { kind: 'parking', series: first.hash })).ok).toBe(false);
    expect((await env.offer(a, { kind: 'parking', series: first.hash })).ok).toBe(true);
  });
});

describe('market rules: who may react', () => {
  it('a visitor reacts to parking, not to the bazaar', async () => {
    const env = await setup();
    const owner = await env.person('Majitel');
    const visitor = await env.person('Turistka', 'visitor');
    const parking = await env.offer(owner, { kind: 'parking', title: 'Stání' });
    const drill = await env.offer(owner, { kind: 'lend' });
    expect((await env.reserve(visitor, owner, parking.hash as string)).ok).toBe(true);
    const exchange = await env.send(
      visitor,
      'exchange',
      { offer: drill.hash as string, counterpart: owner.identity },
      { visibility: 'private', audience: [owner.identity] },
    );
    expect(exchange.ok).toBe(false);
    expect(exchange.message).toMatch(/Návštěvník může reagovat jen na parkování a nabíjení/);
  });

  it('a child under 15 reacts only with the approval of the parent', async () => {
    const env = await setup();
    const owner = await env.person('Majitel');
    const parent = await env.person('Rodič');
    const child = await testPerson(env.service, 'Dítě');
    await env.service.signAs(
      { instance: 'beroun' },
      'credential',
      {
        subject: child.identity,
        tier: 'citizen',
        ageGroup: '13to15',
        guardian: parent.identity,
        method: 'parent',
      },
      { instance: 'beroun', expiresAt: null },
    );
    const parking = await env.offer(owner, { kind: 'parking', title: 'Stání' });
    const before = await env.reserve(child, owner, parking.hash as string);
    expect(before.ok).toBe(false);
    expect(before.message).toMatch(/se schválením rodiče/);

    await env.send(
      parent,
      'guardianSettings',
      {
        child: child.identity,
        approveFriends: true,
        allowOfferReactions: false,
        approvedFriends: [],
      },
      { visibility: 'private', audience: [child.identity] },
    );
    expect((await env.reserve(child, owner, parking.hash as string)).ok).toBe(false);

    await env.send(
      parent,
      'guardianSettings',
      {
        child: child.identity,
        approveFriends: true,
        allowOfferReactions: true,
        approvedFriends: [],
      },
      { visibility: 'private', audience: [child.identity] },
    );
    expect((await env.reserve(child, owner, parking.hash as string)).ok).toBe(true);
  });
});

describe('market rules: reservations and permits', () => {
  it('follows the owner windows, refuses taken slots and non-reservable offers', async () => {
    const env = await setup();
    const owner = await env.person('Majitel');
    const a = await env.person('A');
    const b = await env.person('B');
    const parking = await env.offer(owner, {
      kind: 'parking',
      title: 'Stání',
      windows: [{ from: env.iso(0), to: env.iso(10 * HOUR) }],
    });
    const hash = parking.hash as string;
    expect((await env.reserve(a, owner, hash, 12, 1)).message).toMatch(/jiné časy/);
    expect((await env.reserve(a, owner, hash, 1, 25)).ok).toBe(false);
    expect((await env.reserve(a, owner, hash, 1, 2)).ok).toBe(true);
    expect((await env.permit(owner, a, hash, 1, 2)).ok).toBe(true);
    const clash = await env.reserve(b, owner, hash, 2, 2);
    expect(clash.ok).toBe(false);
    expect(clash.message).toMatch(/povolenka pro někoho jiného/);
    expect((await env.reserve(b, owner, hash, 4, 2)).ok).toBe(true);
    // Only the owner issues a permit.
    expect((await env.permit(b, a, hash, 5, 1)).message).toMatch(/jen majitel/);
    // Friendly charging has no reservations.
    const friendly = await env.offer(owner, {
      kind: 'charging',
      title: 'Zásuvka',
      friendsOnly: true,
    });
    expect((await env.reserve(a, owner, friendly.hash as string)).message).toMatch(/zprávou/);
  });
});

describe('market rules: shared charger', () => {
  async function charger() {
    const env = await setup();
    const owner = await env.person('Majitel');
    const driver = await env.person('Řidič');
    const offer = await env.offer(owner, {
      kind: 'charging',
      title: 'Wallbox',
      charger: { who: 'everyone', pricePerKwh: 700 },
    });
    const hash = offer.hash as string;
    const permit = await env.permit(owner, driver, hash, 0, 2);
    expect(permit.ok).toBe(true);
    const usage = (
      status: 'started' | 'ended' | 'paid',
      extra: Partial<BodyOf<'usage'>> = {},
      by: TestPerson = owner,
      permitHash = permit.hash as string,
    ) =>
      env.send(
        by,
        'usage',
        {
          offer: hash,
          permit: permitHash,
          holder: driver.identity,
          status,
          startedAt: env.iso(0),
          ...extra,
        },
        { visibility: 'private', audience: [driver.identity] },
      );
    return { env, owner, driver, hash, permit: permit.hash as string, usage };
  }

  it('starts for a valid permit, computes the amount and blocks the next reservation until paid', async () => {
    const { env, owner, driver, hash, usage } = await charger();
    expect((await usage('started')).ok).toBe(true);
    // The permit was used once.
    expect((await usage('started', { startedAt: env.iso(1000) })).message).toMatch(
      /už byla použitá/,
    );
    const wrongAmount = await usage('ended', {
      endedAt: env.iso(HOUR),
      energyWh: 10_000,
      amount: 1,
    });
    expect(wrongAmount.ok).toBe(false);
    expect(wrongAmount.message).toMatch(/Částka nesedí/);
    const ended = await usage('ended', { endedAt: env.iso(HOUR), energyWh: 10_000, amount: 7000 });
    expect(ended.ok).toBe(true);

    const blocked = await env.reserve(driver, owner, hash, 5, 1);
    expect(blocked.ok).toBe(false);
    expect(blocked.message).toMatch(/Minulé nabíjení ještě není zaplacené/);

    expect((await usage('paid', { energyWh: 10_000, amount: 7000 })).ok).toBe(true);
    expect((await env.reserve(driver, owner, hash, 5, 1)).ok).toBe(true);
  });

  it('refuses a permit outside its time, a stranger and a forged signer', async () => {
    const { env, owner, driver, hash } = await charger();
    const later = await env.permit(owner, driver, hash, 5, 1);
    expect(later.ok).toBe(true);
    const mallory = await env.person('Podvodník');
    const body = (permitHash: string): BodyOf<'usage'> => ({
      offer: hash,
      permit: permitHash,
      holder: driver.identity,
      status: 'started',
      startedAt: env.iso(0),
    });
    const options = { visibility: 'private' as const, audience: [driver.identity] };
    const early = await env.send(owner, 'usage', body(later.hash as string), options);
    expect(early.ok).toBe(false);
    expect(early.message).toMatch(/ještě neplatí/);
    const stranger = await env.send(mallory, 'usage', body(later.hash as string), options);
    expect(stranger.ok).toBe(false);
    expect(stranger.message).toMatch(/zapíše jen nabíječka majitele/);
    // Window over: move the clock after the permit.
    env.clock.advance(7 * HOUR);
    const late = await env.send(owner, 'usage', body(later.hash as string), options);
    expect(late.ok).toBe(false);
  });
});

describe('market stats', () => {
  it('counts only exchanges both sides confirmed, and thanks', async () => {
    const env = await setup();
    const owner = await env.person('Majitel');
    const a = await env.person('A');
    const offer = await env.offer(owner, { kind: 'give', title: 'Židle' });
    const hash = offer.hash as string;
    const options = (to: TestPerson) => ({
      visibility: 'private' as const,
      audience: [to.identity],
    });
    const stats = async () => {
      const res = await env.app.request(`/api/market/stats?ids=${owner.identity},${a.identity}`);
      return (
        (await res.json()) as { stats: { identity: string; exchanges: number; thanks: number }[] }
      ).stats;
    };
    expect(
      (await env.send(owner, 'exchange', { offer: hash, counterpart: a.identity }, options(a))).ok,
    ).toBe(true);
    expect((await stats()).map((s) => s.exchanges)).toEqual([0, 0]);
    expect(
      (
        await env.send(
          a,
          'exchange',
          { offer: hash, counterpart: owner.identity, thanks: true },
          options(owner),
        )
      ).ok,
    ).toBe(true);
    const [o, p] = await stats();
    expect(o).toMatchObject({ exchanges: 1, thanks: 1 });
    expect(p).toMatchObject({ exchanges: 1, thanks: 0 });
    // Two strangers cannot confirm an exchange of somebody else's offer.
    const c = await env.person('C');
    const stranger = await env.send(
      a,
      'exchange',
      { offer: hash, counterpart: c.identity },
      options(c),
    );
    expect(stranger.ok).toBe(false);
    expect(RecordTypes.exchange.type).toContain('exchange');
  });
});

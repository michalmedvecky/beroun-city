import {
  createRecord,
  createSignedCode,
  generateDeviceKey,
  identityIdForKey,
  signerFromKeyPair,
  toCoarseArea,
  toPoint,
  type IdentityInfo,
  type RecordItem,
  type Signer,
} from '@beroun/records';
import { describe, expect, it } from 'vitest';
import { checkPermitForCharger, type ChargerDeps } from './chargerCheck';
import { MARKET_CODE_KINDS, checkParkingCode, extractCode } from './codes';
import {
  chargeAmount,
  currentOffers,
  formatDistance,
  rankByDistance,
  toOfferView,
  visibleToReader,
} from './domain';
import { DEMO_IBAN, isIban, makePaymentCode, spdText } from './payment';
import { matches, type Subscription } from './subscriptions';

async function person() {
  const signer = await signerFromKeyPair(await generateDeviceKey());
  return { signer, identity: await identityIdForKey(signer.key) };
}
type Person = Awaited<ReturnType<typeof person>>;

function lookupFor(...people: Person[]): ChargerDeps['lookup'] {
  return async (identity) => {
    const found = people.find((p) => p.identity === identity);
    if (!found) throw new Error('unknown');
    return {
      identity,
      keys: [{ key: found.signer.key, addedAt: '2026-01-01T00:00:00.000Z', revokedAt: null }],
      tiers: {},
      memberships: [],
    } as IdentityInfo;
  };
}

async function offerItem(owner: Person, point = toPoint(49.9639, 14.0722), extra = {}) {
  const record = await createRecord(
    'offer',
    {
      kind: 'charging',
      title: 'Wallbox',
      area: toCoarseArea(point),
      exactLocationSharing: 'onRequest',
      ...extra,
    },
    { instance: 'beroun', author: owner.identity, signer: owner.signer },
  );
  return {
    hash: Math.random().toString(16).slice(2).padEnd(64, '0'),
    record,
    instance: 'beroun',
    instanceName: 'Beroun',
    receivedAt: new Date().toISOString(),
    validFrom: null,
    checkpoint: null,
    status: 'active',
  } as unknown as RecordItem;
}

describe('distance and order', () => {
  it('orders offers by distance from the reader, nearest first, over both instances', async () => {
    const owner = await person();
    const near = toOfferView(await offerItem(owner, toPoint(49.9645, 14.073)));
    const far = toOfferView(await offerItem(owner, toPoint(49.952, 14.027)));
    const mid = toOfferView(await offerItem(owner, toPoint(49.9639, 14.09)));
    far.instance = 'kralovy-dvur';
    const reader = toPoint(49.9639, 14.0722);
    const ranked = rankByDistance([far, mid, near], reader);
    expect(ranked.map((r) => r.item)).toEqual([near, mid, far]);
    expect(ranked[0]?.meters).toBeLessThan(400);
    expect(formatDistance(ranked[0]?.meters ?? null)).toMatch(/do 300 m|asi/);
    expect(formatDistance(null)).toContain('neznáme');
  });

  it('puts offers without a known distance last', async () => {
    const owner = await person();
    const a = toOfferView(await offerItem(owner));
    expect(rankByDistance([a], null)[0]?.meters).toBeNull();
  });

  it('shows only the latest offer of a series', async () => {
    const owner = await person();
    const first = await offerItem(owner);
    const renewed = await offerItem(owner, undefined, { series: first.hash });
    (renewed as { receivedAt: string }).receivedAt = new Date(Date.now() + 1000).toISOString();
    const current = currentOffers([first, renewed]);
    expect(current).toHaveLength(1);
    expect(current[0]?.hash).toBe(renewed.hash);
  });

  it('friends-only offers are for friends and the author', async () => {
    const owner = await person();
    const view = toOfferView(await offerItem(owner, undefined, { friendsOnly: true }));
    expect(visibleToReader(view, 'did:demo:x', [])).toBe(false);
    expect(visibleToReader(view, 'did:demo:x', [owner.identity])).toBe(true);
    expect(visibleToReader(view, owner.identity, [])).toBe(true);
  });
});

describe('payment code', () => {
  it('makes a Czech QR payment string and checks IBANs', () => {
    expect(isIban(DEMO_IBAN)).toBe(true);
    expect(isIban('CZ0000000000000000000000')).toBe(false);
    expect(
      makePaymentCode({ iban: DEMO_IBAN, amountMinor: 8680, message: 'Nabíjení č. 5 (demo)' }),
    ).toBe(`SPD*1.0*ACC:${DEMO_IBAN}*AM:86.80*CC:CZK*MSG:NABIJENI C. 5 DEMO`);
    expect(spdText('Žluťoučký kůň')).toBe('ZLUTOUCKY KUN');
    expect(chargeAmount(10_000, 700)).toBe(7000);
  });
});

describe('subscriptions are evaluated in the phone', () => {
  const sub = (partial: Partial<Subscription>): Subscription => ({
    id: 's',
    kinds: [],
    words: '',
    radiusMeters: 1000,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...partial,
  });
  it('matches kind, words without diacritics and radius', async () => {
    const owner = await person();
    const offer = toOfferView(
      await offerItem(owner, toPoint(49.9645, 14.073), { kind: 'lend', title: 'Přívěs za auto' }),
    );
    const reader = toPoint(49.9639, 14.0722);
    expect(matches(sub({ kinds: ['lend'], words: 'privet' }), offer, reader)).toBe(false);
    expect(matches(sub({ kinds: ['lend'], words: 'PRÍVĚS' }), offer, reader)).toBe(true);
    expect(matches(sub({ kinds: ['give'] }), offer, reader)).toBe(false);
    expect(matches(sub({}), offer, toPoint(50.1, 14.5))).toBe(false);
    expect(matches(sub({}), offer, null)).toBe(false);
  });
});

describe('signed codes', () => {
  async function parkingCode(signer: Signer, owner: string) {
    return createSignedCode(
      MARKET_CODE_KINDS.parking,
      { owner, series: 'a'.repeat(64), title: 'Stání' },
      signer,
      { ttlSeconds: 600 },
    );
  }

  it('accepts a code signed by the owner and refuses a forged one with the reason', async () => {
    const owner = await person();
    const stranger = await person();
    const lookup = lookupFor(owner);
    const good = await checkParkingCode(await parkingCode(owner.signer, owner.identity), lookup);
    expect(good.data.owner).toBe(owner.identity);
    // A sticker made by a stranger who writes the owner's identity into it.
    await expect(
      checkParkingCode(await parkingCode(stranger.signer, owner.identity), lookup),
    ).rejects.toThrow(/podvržený/);
    // An identity the server does not know.
    await expect(
      checkParkingCode(await parkingCode(stranger.signer, stranger.identity), lookup),
    ).rejects.toThrow(/nezná/);
    // Expired.
    const old = await createSignedCode(
      MARKET_CODE_KINDS.parking,
      { owner: owner.identity, series: 'a'.repeat(64), title: 'x' },
      owner.signer,
      { ttlSeconds: 60, now: new Date(Date.now() - 3_600_000) },
    );
    await expect(checkParkingCode(old, lookup)).rejects.toThrow(/vypršela/);
    // A code for another purpose.
    const other = await createSignedCode('friend', { owner: owner.identity }, owner.signer, {
      ttlSeconds: 60,
    });
    await expect(checkParkingCode(other, lookup)).rejects.toThrow(/něčemu jinému/);
  });

  it('takes the code from a link as well as from text', () => {
    expect(extractCode('https://x.example/app/sousede/kod?c=abc.def.did%3Akey%3Az6')).toBe(
      'abc.def.did:key:z6',
    );
    expect(extractCode('  abc.def.ghi ')).toBe('abc.def.ghi');
  });
});

describe('the virtual charger checks the permit', () => {
  async function scene(windowFrom: number, windowTo: number) {
    const owner = await person();
    const driver = await person();
    const offerHash = 'b'.repeat(64);
    const permit = await createRecord(
      'permit',
      {
        offer: offerHash,
        holder: driver.identity,
        window: { from: new Date(windowFrom).toISOString(), to: new Date(windowTo).toISOString() },
      },
      {
        instance: 'beroun',
        author: owner.identity,
        signer: owner.signer,
        visibility: 'private',
        audience: [driver.identity],
      },
    );
    const permitHash = 'c'.repeat(64);
    const item = { hash: permitHash, record: permit } as unknown as RecordItem;
    let used: string | null = null;
    const deps: ChargerDeps = {
      lookup: lookupFor(owner, driver),
      getRecord: async (hash) => {
        if (hash !== permitHash) throw new Error('missing');
        return item;
      },
      usageStatus: async () => used,
    };
    const code = (signer: Signer, holder: string, offer = offerHash) =>
      createSignedCode(MARKET_CODE_KINDS.permit, { permit: permitHash, offer, holder }, signer, {
        ttlSeconds: 120,
      });
    return {
      owner,
      driver,
      offerHash,
      deps,
      code,
      target: { offer: offerHash, owner: owner.identity },
      markUsed: () => (used = 'started'),
    };
  }

  const now = Date.now();
  const HOUR = 3_600_000;

  it('lets a valid permit through', async () => {
    const s = await scene(now - HOUR, now + HOUR);
    const ok = await checkPermitForCharger(
      await s.code(s.driver.signer, s.driver.identity),
      s.target,
      s.deps,
    );
    expect(ok.holder).toBe(s.driver.identity);
  });

  it('refuses a permit outside its time and says when it is valid', async () => {
    const early = await scene(now + 3 * HOUR, now + 4 * HOUR);
    await expect(
      checkPermitForCharger(
        await early.code(early.driver.signer, early.driver.identity),
        early.target,
        early.deps,
      ),
    ).rejects.toThrow(/ještě neplatí/);
    const late = await scene(now - 4 * HOUR, now - 3 * HOUR);
    await expect(
      checkPermitForCharger(
        await late.code(late.driver.signer, late.driver.identity),
        late.target,
        late.deps,
      ),
    ).rejects.toThrow(/skončila platnost/);
  });

  it('refuses a forged code, a stranger holding it, another charger and a second use', async () => {
    const s = await scene(now - HOUR, now + HOUR);
    const thief = await person();
    // Signed by a key that is not the holder's.
    await expect(
      checkPermitForCharger(await s.code(thief.signer, s.driver.identity), s.target, s.deps),
    ).rejects.toThrow(/podvržený/);
    // Another charger.
    await expect(
      checkPermitForCharger(
        await s.code(s.driver.signer, s.driver.identity, 'd'.repeat(64)),
        s.target,
        s.deps,
      ),
    ).rejects.toThrow(/jinou nabíječku/);
    // Used once already.
    s.markUsed();
    await expect(
      checkPermitForCharger(await s.code(s.driver.signer, s.driver.identity), s.target, s.deps),
    ).rejects.toThrow(/už byla použitá/);
  });

  it('refuses a permit that somebody changed after it was signed', async () => {
    const s = await scene(now - HOUR, now + HOUR);
    const real = await s.deps.getRecord('c'.repeat(64));
    const tampered = {
      ...(real as RecordItem),
      record: {
        ...(real as RecordItem).record,
        body: {
          ...((real as RecordItem).record.body as object),
          window: {
            from: new Date(now - HOUR).toISOString(),
            to: new Date(now + 99 * HOUR).toISOString(),
          },
        },
      },
    } as RecordItem;
    const deps = { ...s.deps, getRecord: async () => tampered };
    await expect(
      checkPermitForCharger(await s.code(s.driver.signer, s.driver.identity), s.target, deps),
    ).rejects.toThrow(/Podpis povolenky nesedí/);
  });
});

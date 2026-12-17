import {
  createSignedCode,
  generateDeviceKey,
  identityIdForKey,
  RecordTypes,
  signerFromKeyPair,
  type BodyOf,
  type RecordItem,
  type Signer,
} from '@beroun/records';
import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { memoryRecordsConfig } from '../../config.js';
import { testPerson, testService, type TestPerson } from '../../records/testing.js';
import { identityRoutes, expireAnonymousIdentities, readIdentityConfig } from './index.js';

async function setup(env: NodeJS.ProcessEnv = {}) {
  const { service, clock } = await testService();
  const config = readIdentityConfig(env);
  const ctx = {
    config: { accessCode: 'x', port: 0, webDistDir: null, records: memoryRecordsConfig() },
    records: service,
  };
  const app = new Hono().route('/api/identity', identityRoutes(ctx, config));
  async function call(
    person: TestPerson | null,
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
  ) {
    const res = await app.request(`/api/identity${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(person ? { Authorization: await person.auth() } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  }
  const code = (
    signer: Signer,
    kind: string,
    data: unknown,
    ttl = 120,
    now = new Date(service.now()),
  ) => createSignedCode(kind, data, signer, { ttlSeconds: ttl, now });
  return { service, clock, ctx, app, call, code, config };
}

type Env = Awaited<ReturnType<typeof setup>>;

async function verified(env: Env, name: string, tier: 'visitor' | 'resident' | 'citizen') {
  const person = await testPerson(env.service, name);
  if (tier === 'resident') {
    // Bank gives visitor or citizen; resident comes from the office (tested separately).
    await env.service.signAs(
      { instance: 'beroun' },
      'credential',
      { subject: person.identity, tier, ageGroup: 'adult', method: 'office' },
      { instance: 'beroun', expiresAt: null },
    );
  } else {
    const res = await env.call(person, 'POST', '/verify', {
      instance: 'beroun',
      method: 'bank',
      tier,
    });
    expect(res.status).toBe(200);
  }
  return person;
}

async function makeFriends(
  env: Env,
  person: TestPerson,
): Promise<[TestPerson, TestPerson, TestPerson]> {
  const out: TestPerson[] = [];
  for (const name of ['A', 'B', 'C']) {
    const friend = await verified(env, name, 'visitor');
    await befriend(env, person, friend);
    out.push(friend);
  }
  return out as [TestPerson, TestPerson, TestPerson];
}

async function official(env: Env) {
  const clerk = await verified(env, 'Úřednice', 'citizen');
  const res = await env.call(clerk, 'POST', '/personas/setup', { persona: 'clerk' });
  expect(res.status).toBe(200);
  return clerk;
}

async function befriend(env: Env, a: TestPerson, b: TestPerson) {
  const bCode = await env.code(b.signer, 'friend', { identity: b.identity });
  await env.service.ingest(await a.sign('friendship', { friend: b.identity, code: bCode }));
  const aCode = await env.code(a.signer, 'friend', { identity: a.identity });
  await env.service.ingest(await b.sign('friendship', { friend: a.identity, code: aCode }));
}

describe('ověření naoko', () => {
  it('banka dá jen stupně, které dává, a stupeň pak otevře psaní', async () => {
    const env = await setup();
    const ann = await testPerson(env.service, 'Ann');
    const note = await ann.sign('post', { text: 'Ahoj' });
    await expect(env.service.ingest(note)).rejects.toThrow(/potřebuješ stupeň/);

    const wrong = await env.call(ann, 'POST', '/verify', {
      instance: 'beroun',
      method: 'bank',
      tier: 'resident',
    });
    expect(wrong.status).toBe(403);

    const ok = await env.call(ann, 'POST', '/verify', {
      instance: 'beroun',
      method: 'bank',
      tier: 'visitor',
    });
    expect(ok.status).toBe(200);
    expect(env.service.effectiveTier(ann.identity, 'beroun').tier).toBe('visitor');
    await env.service.ingest(await ann.sign('post', { text: 'Ahoj' }));
  });

  it('bez klíče zařízení nejde nic', async () => {
    const env = await setup();
    const res = await env.call(null, 'POST', '/verify', {
      instance: 'beroun',
      method: 'bank',
      tier: 'citizen',
    });
    expect(res.status).toBe(401);
  });

  it('úřad: potvrdit smí jen člen odboru a kód nejde podvrhnout ani použít po vypršení', async () => {
    const env = await setup();
    const clerk = await official(env);
    const ann = await testPerson(env.service, 'Ann');
    const data = { identity: ann.identity, instance: 'beroun' };

    const forged = await env.code(
      (await signerFromKeyPair(await generateDeviceKey())) as Signer,
      'verify-office',
      data,
    );
    const stranger = await env.call(clerk, 'POST', '/office/confirm', {
      code: forged,
      tier: 'resident',
    });
    expect(stranger.status).toBe(403);
    expect(stranger.body.message).toMatch(/podvržený/);

    const code = await env.code(ann.signer, 'verify-office', data);
    const notOfficial = await verified(env, 'Bob', 'citizen');
    expect(
      (await env.call(notOfficial, 'POST', '/office/confirm', { code, tier: 'resident' })).status,
    ).toBe(403);

    const expired = await env.code(
      ann.signer,
      'verify-office',
      data,
      60,
      new Date(env.service.now() - 3_600_000),
    );
    const late = await env.call(clerk, 'POST', '/office/confirm', {
      code: expired,
      tier: 'resident',
    });
    expect(late.status).toBe(403);
    expect(late.body.message).toMatch(/vypršela/);

    const done = await env.call(clerk, 'POST', '/office/confirm', { code, tier: 'resident' });
    expect(done.status).toBe(200);
    expect(env.service.effectiveTier(ann.identity, 'beroun').tier).toBe('resident');
  });

  it('rodič potvrdí dítě, dítě nemá víc než rodič a dostane rodiče do potvrzení', async () => {
    const env = await setup();
    const parent = await verified(env, 'Rodič', 'citizen');
    const child = await testPerson(env.service, 'Dítě');
    const code = await env.code(child.signer, 'verify-parent', {
      identity: child.identity,
      instance: 'beroun',
    });

    const stranger = await verified(env, 'Cizí', 'visitor');
    expect(
      (await env.call(stranger, 'POST', '/parent/confirm', { code, ageGroup: '13to15' })).status,
    ).toBe(403);

    const done = await env.call(parent, 'POST', '/parent/confirm', {
      code,
      ageGroup: '13to15',
      tier: 'resident',
    });
    expect(done.status).toBe(200);
    expect(env.service.effectiveTier(child.identity, 'beroun').tier).toBe('resident');

    // The child's credential is private: only child and parent read it.
    const credentials = env.service.query(
      { types: [RecordTypes.credential.type], subject: child.identity },
      null,
    );
    expect(credentials.items).toHaveLength(0);
    const own = env.service.query(
      { types: [RecordTypes.credential.type], subject: child.identity },
      await env.service.viewerFromCode((await child.auth()).slice('Signed '.length)),
    );
    expect(own.items[0]?.record.body).toMatchObject({
      guardian: parent.identity,
      ageGroup: '13to15',
    });

    // The child cannot verify itself by the bank.
    expect(
      (
        await env.call(child, 'POST', '/verify', {
          instance: 'beroun',
          method: 'bank',
          tier: 'citizen',
        })
      ).status,
    ).toBe(403);
  });
});

describe('dítě a rodič', () => {
  it('nastavení a recept pro dítě podepíše jen rodič a dítě recept nepřepíše', async () => {
    const env = await setup();
    const parent = await verified(env, 'Rodič', 'citizen');
    const other = await verified(env, 'Jiný rodič', 'citizen');
    const child = await testPerson(env.service, 'Dítě');
    const code = await env.code(child.signer, 'verify-parent', {
      identity: child.identity,
      instance: 'beroun',
    });
    await env.call(parent, 'POST', '/parent/confirm', { code, ageGroup: '15to18' });

    const settings = {
      child: child.identity,
      approveFriends: true,
      allowOfferReactions: false,
      approvedFriends: [],
    };
    await expect(
      env.service.ingest(
        await other.sign('guardianSettings', settings, {
          visibility: 'private',
          audience: [child.identity],
        }),
      ),
    ).rejects.toThrow(/jen rodič/);
    await env.service.ingest(
      await parent.sign('guardianSettings', settings, {
        visibility: 'private',
        audience: [child.identity],
      }),
    );

    const recipe: BodyOf<'recipe'> = {
      sources: ['city'],
      order: 'newest',
      forIdentity: child.identity,
      locked: true,
    };
    await expect(env.service.ingest(await other.sign('recipe', recipe))).rejects.toThrow(
      /jen jeho rodič/,
    );
    await env.service.ingest(await parent.sign('recipe', recipe));
    await expect(
      env.service.ingest(await child.sign('recipe', { sources: ['friends'], order: 'newest' })),
    ).rejects.toThrow(/zamkl/);
  });

  it('kámoše dítěte počítá server až po schválení rodiče', async () => {
    const env = await setup();
    const { effectiveFriends } = await import('./index.js');
    const parent = await verified(env, 'Rodič', 'citizen');
    const child = await verified(env, 'Dítě', 'visitor');
    const mate = await verified(env, 'Kamarád', 'visitor');
    const code = await env.code(child.signer, 'verify-parent', {
      identity: child.identity,
      instance: 'beroun',
    });
    await env.call(parent, 'POST', '/parent/confirm', {
      code,
      ageGroup: '15to18',
      tier: 'visitor',
    });
    await befriend(env, child, mate);
    expect(effectiveFriends(env.service, child.identity)).toEqual([mate.identity]);
    await env.service.ingest(
      await parent.sign(
        'guardianSettings',
        {
          child: child.identity,
          approveFriends: true,
          allowOfferReactions: false,
          approvedFriends: [],
        },
        { visibility: 'private', audience: [child.identity] },
      ),
    );
    expect(effectiveFriends(env.service, child.identity)).toEqual([]);
    await env.service.ingest(
      await parent.sign(
        'guardianSettings',
        {
          child: child.identity,
          approveFriends: true,
          allowOfferReactions: false,
          approvedFriends: [mate.identity],
        },
        { visibility: 'private', audience: [child.identity] },
      ),
    );
    expect(effectiveFriends(env.service, child.identity)).toEqual([mate.identity]);
  });
});

describe('kámoši', () => {
  it('kámošství vznikne, když ho zapíšou oba', async () => {
    const env = await setup();
    const { friendsOf } = await import('./index.js');
    const ann = await verified(env, 'Ann', 'visitor');
    const bob = await verified(env, 'Bob', 'visitor');
    const bobCode = await env.code(bob.signer, 'friend', { identity: bob.identity });
    await env.service.ingest(await ann.sign('friendship', { friend: bob.identity, code: bobCode }));
    expect(friendsOf(env.service, ann.identity)).toEqual([]);
    const annCode = await env.code(ann.signer, 'friend', { identity: ann.identity });
    await env.service.ingest(await bob.sign('friendship', { friend: ann.identity, code: annCode }));
    expect(friendsOf(env.service, ann.identity)).toEqual([bob.identity]);
  });

  it('podvržený, cizí a prošlý kód server odmítne a řekne proč', async () => {
    const env = await setup();
    const ann = await verified(env, 'Ann', 'visitor');
    const bob = await verified(env, 'Bob', 'visitor');
    const eve = await verified(env, 'Eva', 'visitor');

    // Eve claims to be Bob with her own key.
    const forged = await env.code(eve.signer, 'friend', { identity: bob.identity });
    await expect(
      env.service.ingest(await ann.sign('friendship', { friend: bob.identity, code: forged })),
    ).rejects.toThrow(/podvržen/);

    // Changed payload.
    const real = await env.code(bob.signer, 'friend', { identity: bob.identity });
    const [payload, sig, key] = real.split('.');
    const changed = Buffer.from(
      JSON.stringify({
        ...JSON.parse(Buffer.from(payload as string, 'base64url').toString()),
        data: { identity: eve.identity },
      }),
    ).toString('base64url');
    await expect(
      env.service.ingest(
        await ann.sign('friendship', { friend: bob.identity, code: `${changed}.${sig}.${key}` }),
      ),
    ).rejects.toThrow(/Podpis kódu nesedí/);

    // Code of somebody else than the friend.
    const eveCode = await env.code(eve.signer, 'friend', { identity: eve.identity });
    await expect(
      env.service.ingest(await ann.sign('friendship', { friend: bob.identity, code: eveCode })),
    ).rejects.toThrow(/někomu jinému/);

    // Expired.
    const old = await env.code(bob.signer, 'friend', { identity: bob.identity });
    env.clock.advance(10 * 60_000);
    await expect(
      env.service.ingest(await ann.sign('friendship', { friend: bob.identity, code: old })),
    ).rejects.toThrow(/vypršela/);

    // Wrong kind of code.
    const wrong = await env.code(bob.signer, 'verify-office', { identity: bob.identity });
    await expect(
      env.service.ingest(await ann.sign('friendship', { friend: bob.identity, code: wrong })),
    ).rejects.toThrow(/jinému/);
  });
});

describe('federace', () => {
  it('občan Berouna je v Králově Dvoře návštěvník a obráceně', async () => {
    const env = await setup();
    const ann = await verified(env, 'Ann', 'citizen');
    await env.call(ann, 'POST', '/seen');
    expect(env.service.effectiveTier(ann.identity, 'kralovy-dvur')).toMatchObject({
      tier: 'visitor',
      via: 'recognition',
    });

    const bob = await testPerson(env.service, 'Bob');
    await env.call(bob, 'POST', '/verify', {
      instance: 'kralovy-dvur',
      method: 'bank',
      tier: 'citizen',
    });
    expect(env.service.effectiveTier(bob.identity, 'kralovy-dvur').tier).toBe('citizen');
    expect(env.service.effectiveTier(bob.identity, 'beroun').tier).toBe('visitor');
  });
});

describe('ztráta mobilu', () => {
  async function newDevice(env: Env, identity: string, instance = 'beroun') {
    const signer = await signerFromKeyPair(await generateDeviceKey());
    const code = await env.code(signer, 'recovery', { identity, instance }, 900);
    return { signer, code };
  }

  it('banka: nový klíč se připojí, starý neplatí od okamžiku T a starší záznamy zůstanou', async () => {
    const env = await setup();
    const ann = await verified(env, 'Ann', 'citizen');
    const before = (await env.service.ingest(await ann.sign('post', { text: 'Starý příspěvek' })))
      .item;
    const device = await newDevice(env, ann.identity);

    const started = await env.call(null, 'POST', '/recovery', {
      code: device.code,
      method: 'bank',
    });
    expect(started.status).toBe(201);
    expect(started.body.status).toBe('ready');
    const done = await env.call(null, 'POST', '/recovery/finish', { code: device.code });
    expect(done.status).toBe(200);
    expect(done.body.revoked).toBe(1);

    await expect(
      env.service.ingest(await ann.sign('post', { text: 'Ze ztraceného' })),
    ).rejects.toThrow(/zamčený/);
    expect(env.service.keyRow(device.signer.key)?.identity).toBe(ann.identity);
    expect(env.service.get(before.hash, null)).toMatchObject({ status: 'active' });
    const by = await env.call(null, 'GET', `/by-key/${encodeURIComponent(device.signer.key)}`);
    expect(by.body.identity).toBe(ann.identity);
  });

  it('banka nepozná identitu, která nebyla ověřená', async () => {
    const env = await setup();
    const ann = await testPerson(env.service, 'Ann');
    const device = await newDevice(env, ann.identity);
    const res = await env.call(null, 'POST', '/recovery', { code: device.code, method: 'bank' });
    expect(res.status).toBe(403);
  });

  it('úřednice potvrdí na přepážce, cizí člověk ne', async () => {
    const env = await setup();
    const clerk = await official(env);
    const ann = await verified(env, 'Ann', 'citizen');
    const device = await newDevice(env, ann.identity);
    await env.call(null, 'POST', '/recovery', { code: device.code, method: 'office' });
    const stranger = await verified(env, 'Bob', 'citizen');
    expect(
      (await env.call(stranger, 'POST', '/recovery/confirm', { code: device.code })).status,
    ).toBe(403);
    expect((await env.call(null, 'POST', '/recovery/finish', { code: device.code })).status).toBe(
      403,
    );
    expect((await env.call(clerk, 'POST', '/recovery/confirm', { code: device.code })).status).toBe(
      200,
    );
    expect((await env.call(null, 'POST', '/recovery/finish', { code: device.code })).status).toBe(
      200,
    );
  });

  it('rodič obnoví dětský účet', async () => {
    const env = await setup();
    const parent = await verified(env, 'Rodič', 'citizen');
    const child = await testPerson(env.service, 'Dítě');
    const c = await env.code(child.signer, 'verify-parent', {
      identity: child.identity,
      instance: 'beroun',
    });
    await env.call(parent, 'POST', '/parent/confirm', { code: c, ageGroup: '13to15' });
    const device = await newDevice(env, child.identity);
    expect(
      (await env.call(null, 'POST', '/recovery', { code: device.code, method: 'parent' })).status,
    ).toBe(201);
    expect(
      (await env.call(parent, 'POST', '/recovery/confirm', { code: device.code })).status,
    ).toBe(200);
    expect((await env.call(null, 'POST', '/recovery/finish', { code: device.code })).status).toBe(
      200,
    );
  });

  it('tři kámoši, čekací lhůta, přeskočení a zastavení původním zařízením', async () => {
    const env = await setup();
    const ann = await verified(env, 'Ann', 'visitor');
    const friends = await makeFriends(env, ann);
    const device = await newDevice(env, ann.identity);
    expect(
      (await env.call(null, 'POST', '/recovery', { code: device.code, method: 'friends' })).status,
    ).toBe(201);

    const outsider = await verified(env, 'Cizí', 'visitor');
    expect(
      (await env.call(outsider, 'POST', '/recovery/confirm', { code: device.code })).status,
    ).toBe(403);

    await env.call(friends[0], 'POST', '/recovery/confirm', { code: device.code });
    await env.call(friends[0], 'POST', '/recovery/confirm', { code: device.code });
    await env.call(friends[1], 'POST', '/recovery/confirm', { code: device.code });
    let status = await env.call(null, 'POST', '/recovery/status', { code: device.code });
    expect(status.body).toMatchObject({ status: 'waiting_helper', attestations: 2 });
    await env.call(friends[2], 'POST', '/recovery/confirm', { code: device.code });
    status = await env.call(null, 'POST', '/recovery/status', { code: device.code });
    expect(status.body.status).toBe('waiting_period');

    // The old device sees the request and stops it.
    const pending = await env.call(ann, 'GET', '/recovery/pending');
    expect(pending.body.requests).toHaveLength(1);
    expect((await env.call(ann, 'POST', '/recovery/stop')).body.stopped).toBe(1);
    expect(
      (await env.call(null, 'POST', '/recovery/finish', { code: device.code, skipWait: true }))
        .status,
    ).toBe(403);

    // A second try goes through; the wait is short and can be skipped.
    const second = await newDevice(env, ann.identity);
    await env.call(null, 'POST', '/recovery', { code: second.code, method: 'friends' });
    for (const friend of friends)
      await env.call(friend, 'POST', '/recovery/confirm', { code: second.code });
    expect((await env.call(null, 'POST', '/recovery/finish', { code: second.code })).status).toBe(
      403,
    );
    env.clock.advance(env.config.recoveryWaitSeconds * 1000 + 1);
    expect((await env.call(null, 'POST', '/recovery/finish', { code: second.code })).status).toBe(
      200,
    );
  });

  it('přeskočení čekací lhůty jde vypnout', async () => {
    const env = await setup({ RECOVERY_ALLOW_SKIP: 'false' });
    const ann = await verified(env, 'Ann', 'visitor');
    const friends = await makeFriends(env, ann);
    const device = await newDevice(env, ann.identity);
    await env.call(null, 'POST', '/recovery', { code: device.code, method: 'friends' });
    for (const friend of friends)
      await env.call(friend, 'POST', '/recovery/confirm', { code: device.code });
    expect(
      (await env.call(null, 'POST', '/recovery/finish', { code: device.code, skipWait: true }))
        .status,
    ).toBe(403);
  });

  it('zamčený klíč: nové záznamy server odmítne, staré dál ukazuje', async () => {
    const env = await setup();
    const ann = await verified(env, 'Ann', 'visitor');
    const old = (await env.service.ingest(await ann.sign('post', { text: 'Před zamčením' }))).item;
    await env.service.ingest(
      await ann.sign('keyRevocation', {
        identity: ann.identity,
        key: ann.signer.key,
        reason: 'lost',
      }),
    );
    await expect(
      env.service.ingest(await ann.sign('post', { text: 'Po zamčení' })),
    ).rejects.toThrow(/zamčený/);
    expect(env.service.get(old.hash, null)).toMatchObject({ status: 'active' });
    expect(env.service.query({ types: [RecordTypes.post.type] }, null).items).toHaveLength(1);
  });
});

describe('druhé zařízení', () => {
  it('stávající klíč připojí nový klíč k identitě', async () => {
    const env = await setup();
    const ann = await testPerson(env.service, 'Ann');
    const second = await signerFromKeyPair(await generateDeviceKey());
    const link = await env.code(second, 'device-link', { label: 'tablet' }, 300);
    expect(link.split('.')).toHaveLength(3);
    await env.service.ingest(
      await ann.sign('deviceKey', { identity: ann.identity, key: second.key, label: 'tablet' }),
    );
    const info = env.service.identityInfo(ann.identity);
    expect(info?.keys.map((k) => k.key)).toContain(second.key);
    expect(await identityIdForKey(second.key)).not.toBe(ann.identity);
    // The new key can lock the old one.
    const revoke = (await import('@beroun/records')).createRecord;
    const record = await revoke(
      'keyRevocation',
      { identity: ann.identity, key: ann.signer.key, reason: 'lost' },
      {
        instance: 'beroun',
        author: ann.identity,
        signer: second,
        now: new Date(env.service.now()),
      },
    );
    await env.service.ingest(record);
    await expect(env.service.ingest(await ann.sign('note', { text: 'x' }))).rejects.toThrow(
      /zamčený/,
    );
  });
});

describe('instituce', () => {
  it('správce přidá a odebere člena, odebraný ztratí přístup', async () => {
    const env = await setup();
    const boss = await verified(env, 'Šéf', 'citizen');
    const worker = await verified(env, 'Pracovník', 'visitor');

    const created = await env.call(boss, 'POST', '/institutions', {
      instance: 'beroun',
      name: 'Knihovna U Řeky',
      kind: 'library',
    });
    expect(created.status).toBe(201);
    const id = created.body.id as string;
    expect(
      (
        await env.call(worker, 'POST', '/institutions', {
          instance: 'beroun',
          name: 'Knihovna U Řeky',
        })
      ).status,
    ).toBe(403);

    const note = (actor: TestPerson, text: string) =>
      actor.sign('post', { text }, { actingFor: id });
    await expect(env.service.ingest(await note(worker, 'Dřív než člen'))).rejects.toThrow(
      /nejsi její člen/,
    );

    await env.service.ingest(
      await boss.sign(
        'membership',
        { institution: id, member: worker.identity, role: 'member', title: 'knihovník' },
        { actingFor: id },
      ),
    );
    await env.service.ingest(await note(worker, 'Jako člen'));
    const detail = await env.call(null, 'GET', `/institutions/${encodeURIComponent(id)}`);
    expect((detail.body.members as unknown[]).length).toBe(2);

    await env.service.ingest(
      await boss.sign(
        'membership',
        { institution: id, member: worker.identity, role: 'removed' },
        { actingFor: id },
      ),
    );
    await expect(env.service.ingest(await note(worker, 'Po odebrání'))).rejects.toThrow(
      /nejsi její člen/,
    );
    // A worker cannot appoint members.
    await expect(
      env.service.ingest(
        await worker.sign(
          'membership',
          { institution: id, member: worker.identity, role: 'admin' },
          { actingFor: id },
        ),
      ),
    ).rejects.toThrow();
    const after = await env.call(null, 'GET', `/institutions/${encodeURIComponent(id)}`);
    expect((after.body.members as unknown[]).length).toBe(1);
    expect(env.service.memberships(worker.identity)).toEqual([]);
  });

  it('neveřejný záznam instituce odebraný člen už nepřečte', async () => {
    const env = await setup();
    const boss = await verified(env, 'Šéf', 'citizen');
    const worker = await verified(env, 'Pracovník', 'visitor');
    const created = await env.call(boss, 'POST', '/institutions', {
      instance: 'beroun',
      name: 'Spolek',
      kind: 'club',
    });
    const id = created.body.id as string;
    await env.service.ingest(
      await boss.sign(
        'membership',
        { institution: id, member: worker.identity, role: 'member' },
        { actingFor: id },
      ),
    );
    const hiddenResult = await env.service.ingest(
      await boss.sign(
        'post',
        { text: 'Jen pro spolek' },
        { actingFor: id, visibility: 'encrypted', audience: [id] },
      ),
    );
    const hidden = hiddenResult.item;
    const read = async () => {
      const viewer = await env.service.viewerFromCode(
        (await worker.auth()).slice('Signed '.length),
      );
      return env.service
        .query({ types: [RecordTypes.post.type] }, viewer)
        .items.map((i: RecordItem) => i.hash);
    };
    expect(await read()).toContain(hidden.hash);
    await env.service.ingest(
      await boss.sign(
        'membership',
        { institution: id, member: worker.identity, role: 'removed' },
        { actingFor: id },
      ),
    );
    expect(await read()).not.toContain(hidden.hash);
  });
});

describe('postavy', () => {
  it('dva trenéři naráz založí jeden spolek, ne dva', async () => {
    const env = await setup();
    const a = await testPerson(env.service, 'Trenér A');
    const b = await testPerson(env.service, 'Trenér B');
    const [ra, rb] = await Promise.all([
      env.call(a, 'POST', '/personas/setup', { persona: 'coach' }),
      env.call(b, 'POST', '/personas/setup', { persona: 'coach' }),
    ]);
    expect([ra.status, rb.status]).toEqual([200, 200]);
    const list = await env.call(null, 'GET', '/institutions?instance=beroun');
    const names = (list.body.institutions as { name: string }[]).map((i) => i.name);
    expect(names.filter((n) => n === 'SK Pokusný Beroun')).toHaveLength(1);
  });

  it('postava dostane stupeň a členství, úřednice smí potvrzovat', async () => {
    const env = await setup();
    const clerk = await testPerson(env.service, 'Úřednice');
    const res = await env.call(clerk, 'POST', '/personas/setup', { persona: 'clerk' });
    expect(res.status).toBe(200);
    expect(env.service.effectiveTier(clerk.identity, 'beroun').tier).toBe('citizen');
    expect(env.service.memberships(clerk.identity)).toHaveLength(1);
    // Setting up again changes nothing.
    await env.call(clerk, 'POST', '/personas/setup', { persona: 'clerk' });
    expect(env.service.memberships(clerk.identity)).toHaveLength(1);
    const list = await env.call(null, 'GET', '/institutions?instance=beroun');
    expect((list.body.institutions as unknown[]).length).toBe(1);

    const teen = await testPerson(env.service, 'Teen');
    expect((await env.call(teen, 'POST', '/personas/setup', { persona: 'teenager' })).status).toBe(
      400,
    );
    const parent = await testPerson(env.service, 'Máma');
    await env.call(parent, 'POST', '/personas/setup', { persona: 'parent' });
    expect(
      (
        await env.call(teen, 'POST', '/personas/setup', {
          persona: 'teenager',
          guardian: parent.identity,
        })
      ).status,
    ).toBe(200);
    const children = await env.call(parent, 'GET', '/children?instance=beroun');
    expect((children.body.children as { identity: string }[])[0]?.identity).toBe(teen.identity);
  });
});

describe('zánik anonymní identity', () => {
  it('nepoužitá anonymní identita přijde o klíče, ověřená ne', async () => {
    const env = await setup({ ANONYMOUS_IDENTITY_TTL_SECONDS: '3600' });
    const anon = await testPerson(env.service, 'Anonym');
    const used = await testPerson(env.service, 'Používaný');
    const kept = await verified(env, 'Ověřený', 'visitor');
    env.clock.advance(1800_000);
    await env.call(used, 'POST', '/seen');
    env.clock.advance(1800_000 + 1);
    const expired = await expireAnonymousIdentities(env.ctx, env.config);
    expect(expired).toEqual([anon.identity]);
    await expect(env.service.ingest(await anon.sign('note', { text: 'x' }))).rejects.toThrow(
      /zamčený/,
    );
    await env.service.ingest(await used.sign('note', { text: 'ještě žiju' }));
    await env.service.ingest(await kept.sign('note', { text: 'ověřený žije' }));
  });
});

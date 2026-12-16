/* eslint-disable @typescript-eslint/no-explicit-any -- test reads untyped JSON answers */
import { RSABSSA } from '@cloudflare/blindrsa-ts';
import {
  createRecord,
  generateDeviceKey,
  signerFromKeyPair,
  type BodyOf,
  type RecordItem,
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
import { recordRoutes } from '../../records/index.js';
import { b64u } from './ballot.js';
import { readVotingConfig } from './config.js';
import { votingFeatureRoutes } from './index.js';

const suite = RSABSSA.SHA384.PSS.Deterministic();
const HOUR = 3600_000;
const DAY = 24 * HOUR;

async function setup(env: NodeJS.ProcessEnv = {}) {
  const { service, clock } = await testService();
  const config = readVotingConfig({
    VOTING_RESULTS_THRESHOLD: '3',
    PROPOSAL_SIGNATURE_THRESHOLD: '3',
    PROPOSAL_RESPONSE_SECONDS: String(10 * 60),
    ...env,
  });
  const ctx = {
    config: { accessCode: 'x', port: 0, webDistDir: null, records: memoryRecordsConfig() },
    records: service,
  };
  const app = new Hono()
    .route('/api', recordRoutes(service))
    .route('/api/voting', votingFeatureRoutes(ctx, config));
  async function call(
    person: TestPerson | null,
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
  ) {
    const res = await app.request(`/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(person ? { Authorization: await person.auth() } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as Record<string, any> };
  }
  const admin = await testPerson(service, 'Správce');
  await grantTier(service, admin.identity, 'citizen');
  const institution = await testInstitution(service, admin.identity, {
    name: 'Odbor testů',
    kind: 'department',
  });
  async function voter(name: string, tier: 'visitor' | 'resident' | 'citizen' = 'resident') {
    const person = await testPerson(service, name);
    await grantTier(service, person.identity, tier);
    return person;
  }
  async function announce(patch: Partial<BodyOf<'poll'>> = {}, actingFor = institution) {
    const now = service.now();
    const body: BodyOf<'poll'> = {
      title: 'Lavičky',
      question: 'Víc laviček?',
      kind: 'budget',
      options: [
        { id: 'a', label: 'Ano' },
        { id: 'b', label: 'Ne' },
      ],
      mode: 'single',
      eligibility: { minTier: 'resident', instances: ['beroun'] },
      opensAt: new Date(now - HOUR).toISOString(),
      closesAt: new Date(now + DAY).toISOString(),
      respondBy: new Date(now + 2 * DAY).toISOString(),
      ...patch,
    };
    for (const key of Object.keys(body) as (keyof typeof body)[]) {
      if (body[key] === undefined) delete body[key];
    }
    const record = await admin.sign('poll', body, { actingFor });
    return (await service.ingest(record)).item.hash;
  }
  /** The whole voter side: blind, take a ballot, unblind, sign the vote with a one-time key. */
  async function vote(person: TestPerson, poll: string, option = 'a', instance = 'beroun') {
    const issuer = await call(null, 'GET', `/voting/polls/${poll}/issuer?instance=${instance}`);
    const publicKey = await crypto.subtle.importKey(
      'jwk',
      issuer.body.publicKey,
      { name: 'RSA-PSS', hash: 'SHA-384' },
      true,
      ['verify'],
    );
    const message = crypto.getRandomValues(new Uint8Array(32));
    const { blindedMsg, inv } = await suite.blind(publicKey, message);
    const taken = await call(person, 'POST', `/voting/polls/${poll}/ballot`, {
      blinded: b64u(blindedMsg),
      instance,
    });
    if (taken.status !== 201) return { taken };
    const signature = await suite.finalize(
      publicKey,
      message,
      new Uint8Array(Buffer.from(taken.body.blindSignature, 'base64url')),
      inv,
    );
    const ballot = `v1.${instance}.${b64u(message)}.${b64u(signature)}`;
    const signer = await signerFromKeyPair(await generateDeviceKey());
    const record = await createRecord(
      'vote',
      { poll, choices: [{ option }], ballot },
      { instance, author: signer.key, signer, now: new Date(service.now()) },
    );
    return { taken, record, ballot, signer };
  }
  async function castVote(person: TestPerson, poll: string, option = 'a') {
    const made = await vote(person, poll, option);
    if (!made.record) throw new Error(`Lístek nebyl vydán: ${JSON.stringify(made.taken.body)}`);
    return (await service.ingest(made.record)).item;
  }
  return { service, clock, config, app, call, admin, institution, voter, announce, vote, castVote };
}

describe('hlasování: lístek a jeden hlas', () => {
  it('člověk dostane lístek, hlasuje jednorázovým klíčem a hlas se spočítá', async () => {
    const t = await setup();
    const poll = await t.announce();
    const person = await t.voter('Eva');
    const item = await t.castVote(person, poll, 'b');
    // The vote is signed by a one-time key, not by the identity.
    expect(item.record.author).toBe(item.record.deviceKey);
    expect(item.record.author).not.toBe(person.identity);
    const issuances = await t.call(
      null,
      'GET',
      `/records?type=city.beroun.vote.ballotIssuance&subject=${poll}`,
    );
    expect(issuances.body.items).toHaveLength(1);
    expect(issuances.body.items[0].record.body.voter).toBe(person.identity);
    const detail = await t.call(null, 'GET', `/voting/polls/${poll}`);
    expect(detail.body.participants).toBe(1);
  });

  it('druhý lístek téže identity nedostane, ani z jiného zařízení', async () => {
    const t = await setup();
    const poll = await t.announce();
    const person = await t.voter('Eva');
    await t.castVote(person, poll);
    // "Another device": the same identity with a second key.
    const second = await signerFromKeyPair(await generateDeviceKey());
    await t.service.ingest(
      await createRecord(
        'deviceKey',
        { identity: person.identity, key: second.key },
        {
          instance: 'beroun',
          author: person.identity,
          signer: person.signer,
          now: new Date(t.service.now()),
        },
      ),
    );
    const other: TestPerson = { ...person, signer: second };
    other.auth = async () =>
      (await import('@beroun/records'))
        .createSignedCode('session', { identity: person.identity }, second, {
          ttlSeconds: 300,
          now: new Date(t.service.now()),
        })
        .then((c) => `Signed ${c}`);
    const again = await t.vote(other, poll);
    expect(again.taken.status).toBe(409);
    expect(again.taken.body.message).toContain('už vyzvedl');
  });

  it('anonymní identita a návštěvník nehlasují a dostanou důvod', async () => {
    const t = await setup();
    const poll = await t.announce();
    const anonymous = await testPerson(t.service, 'Host');
    const visitor = await t.voter('Turista', 'visitor');
    for (const [person, text] of [
      [anonymous, 'Anonymní identita nehlasuje'],
      [visitor, 'Návštěvník nehlasuje'],
    ] as const) {
      const got = await t.vote(person, poll);
      expect(got.taken.status).toBe(403);
      expect(got.taken.body.message).toContain(text);
      const info = await t.call(person, 'GET', `/voting/polls/${poll}`);
      expect(info.body.eligibilityForMe.eligible).toBe(false);
    }
  });

  it('věk bere z potvrzení: mládežnický rozpočet je jen pro určité skupiny', async () => {
    const t = await setup();
    const poll = await t.announce({
      kind: 'youthBudget',
      eligibility: { minTier: 'resident', instances: ['beroun'], ageGroups: ['15to18'] },
    });
    const adult = await t.voter('Dospělý', 'citizen');
    await t.service.signAs(
      { instance: 'beroun' },
      'credential',
      { subject: adult.identity, tier: 'citizen', ageGroup: 'adult', method: 'bank' },
      { instance: 'beroun', expiresAt: null },
    );
    const teen = await t.voter('Teen', 'citizen');
    await t.service.signAs(
      { instance: 'beroun' },
      'credential',
      { subject: teen.identity, tier: 'citizen', ageGroup: '15to18', method: 'parent' },
      { instance: 'beroun', expiresAt: null },
    );
    expect((await t.vote(adult, poll)).taken.status).toBe(403);
    expect((await t.vote(teen, poll)).taken.status).toBe(201);
  });

  it('lístek jde použít jen jednou a podvržený lístek neprojde', async () => {
    const t = await setup();
    const poll = await t.announce();
    const eva = await t.voter('Eva');
    const made = await t.vote(eva, poll);
    await t.service.ingest(made.record!);
    // The same ballot again, with another one-time key.
    const signer = await signerFromKeyPair(await generateDeviceKey());
    const replay = await createRecord(
      'vote',
      { poll, choices: [{ option: 'b' }], ballot: made.ballot! },
      { instance: 'beroun', author: signer.key, signer, now: new Date(t.service.now()) },
    );
    await expect(t.service.ingest(replay)).rejects.toThrow(/už byl použitý/);
    // A ballot with a made-up signature.
    const parts = made.ballot!.split('.');
    const forged = `v1.beroun.${b64u(crypto.getRandomValues(new Uint8Array(32)))}.${parts[3]}`;
    const fake = await createRecord(
      'vote',
      { poll, choices: [{ option: 'b' }], ballot: forged },
      { instance: 'beroun', author: signer.key, signer, now: new Date(t.service.now()) },
    );
    await expect(t.service.ingest(fake)).rejects.toThrow(/platné razítko/);
    // Without a ballot at all.
    const bare = await createRecord(
      'vote',
      { poll, choices: [{ option: 'b' }], ballot: 'jen-tak' },
      { instance: 'beroun', author: signer.key, signer, now: new Date(t.service.now()) },
    );
    await expect(t.service.ingest(bare)).rejects.toThrow(/správný tvar/);
  });

  it('hlasovat jde jen v době hlasování', async () => {
    const t = await setup();
    const poll = await t.announce();
    const eva = await t.voter('Eva');
    const made = await t.vote(eva, poll);
    t.clock.advance(2 * DAY);
    await expect(t.service.ingest(made.record!)).rejects.toThrow(/skončilo/);
    const late = await t.vote(await t.voter('Pozdě'), poll);
    expect(late.taken.status).toBe(403);
  });
});

describe('výsledky a práh', () => {
  const PEOPLE = ['Adam', 'Bára', 'Cyril'];

  it('pod prahem odpovědi serveru neobsahují rozdělení hlasů ani hlasy samotné', async () => {
    const t = await setup();
    const poll = await t.announce({ kind: 'weekly' });
    for (const name of PEOPLE.slice(0, 2)) await t.castVote(await t.voter(name), poll, 'b');

    const detail = await t.call(null, 'GET', `/voting/polls/${poll}`);
    expect(detail.body.resultsVisible).toBe(false);
    expect(detail.body.resultsReason).toBe('threshold');
    expect(detail.body.results).toBeNull();
    expect(detail.body.participants).toBe(2);
    const list = await t.call(null, 'GET', '/voting/polls');
    expect(list.body.polls[0].results).toBeNull();
    const weekly = await t.call(null, 'GET', '/voting/weekly?instance=beroun');
    expect(weekly.body.poll.results).toBeNull();
    const votes = await t.call(null, 'GET', `/voting/polls/${poll}/votes`);
    expect(votes.body).toMatchObject({ visible: false, votes: null, participants: 2 });
    // The general record API hides the votes too, in a list and one by one.
    const records = await t.call(null, 'GET', '/records?type=city.beroun.vote.vote');
    expect(records.body.items).toEqual([]);
    const hash = t.service.db.get<{ hash: string }>(
      "SELECT hash FROM records WHERE type = 'city.beroun.vote.vote' LIMIT 1",
    )?.hash as string;
    expect((await t.call(null, 'GET', `/records/${hash}`)).status).toBe(404);
    // No response contains a count per option or a vote.
    for (const text of [detail, list, weekly, votes].map((r) => JSON.stringify(r.body))) {
      expect(text).not.toMatch(/"choices"|"points":\d|"votes":\d/);
    }
  });

  it('otázka týdne ukáže výsledek hned po prahu, rozpočet až po uzávěrce', async () => {
    const t = await setup();
    const weekly = await t.announce({ kind: 'weekly' });
    const budget = await t.announce({ kind: 'budget', mode: 'multiple' });
    for (const name of PEOPLE) {
      const person = await t.voter(name);
      await t.castVote(person, weekly, name === 'Cyril' ? 'b' : 'a');
      await t.castVote(person, budget, 'a');
    }
    const w = await t.call(null, 'GET', `/voting/polls/${weekly}`);
    expect(w.body.resultsVisible).toBe(true);
    expect(w.body.results.options.find((o: { id: string }) => o.id === 'a').votes).toBe(2);
    const b = await t.call(null, 'GET', `/voting/polls/${budget}`);
    expect(b.body.resultsVisible).toBe(false);
    expect(b.body.resultsReason).toBe('notYet');
    expect(b.body.results).toBeNull();
    expect(
      (await t.call(null, 'GET', '/records?type=city.beroun.vote.vote')).body.items,
    ).toHaveLength(3);
    t.clock.advance(2 * DAY);
    const after = await t.call(null, 'GET', `/voting/polls/${budget}`);
    expect(after.body.resultsVisible).toBe(true);
    expect(after.body.results.votes).toBe(3);
    const list = await t.call(null, 'GET', `/voting/polls/${budget}/votes`);
    expect(list.body.visible).toBe(true);
    expect(list.body.votes).toHaveLength(3);
  });

  it('veřejný seznam hlasů dá při přepočtu stejný výsledek jako server a potvrzenka hlas najde', async () => {
    const t = await setup();
    const poll = await t.announce({
      kind: 'weekly',
      options: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'c', label: 'C' },
      ],
    });
    const mine: RecordItem[] = [];
    for (const [i, name] of ['Adam', 'Bára', 'Cyril', 'Dana'].entries()) {
      mine.push(await t.castVote(await t.voter(name), poll, ['a', 'b', 'a', 'c'][i] as string));
    }
    const listed = await t.call(null, 'GET', `/voting/polls/${poll}/votes`);
    const recount = new Map<string, number>();
    for (const vote of listed.body.votes) {
      for (const choice of vote.choices)
        recount.set(choice.option, (recount.get(choice.option) ?? 0) + 1);
    }
    const server = await t.call(null, 'GET', `/voting/polls/${poll}`);
    for (const option of server.body.results.options) {
      expect(recount.get(option.id) ?? 0).toBe(option.votes);
    }
    const receipt = await t.call(null, 'GET', `/voting/polls/${poll}/receipt/${mine[1]!.hash}`);
    expect(receipt.body.found).toBe(true);
    expect(listed.body.votes.some((v: { hash: string }) => v.hash === mine[1]!.hash)).toBe(true);
  });

  it('práh jde nastavit prostředím', async () => {
    const t = await setup({ VOTING_RESULTS_THRESHOLD: '20' });
    const poll = await t.announce({ kind: 'weekly' });
    for (const name of PEOPLE) await t.castVote(await t.voter(name), poll);
    const detail = await t.call(null, 'GET', `/voting/polls/${poll}`);
    expect(detail.body.threshold).toBe(20);
    expect(detail.body.results).toBeNull();
    expect((await t.call(null, 'GET', '/voting/config')).body.resultsThreshold).toBe(20);
  });

  it('hlasy zapsané nástroji serveru (seed) se berou a nejdou podvrhnout z klienta', async () => {
    const t = await setup();
    const poll = await t.announce({ kind: 'weekly' });
    for (let i = 0; i < 3; i++) {
      const signer = await signerFromKeyPair(await generateDeviceKey());
      const record = await createRecord(
        'vote',
        { poll, choices: [{ option: 'a' }], ballot: `demo-lístek-${i}x` },
        { instance: 'beroun', author: signer.key, signer, now: new Date(t.service.now()) },
      );
      await t.service.ingest(record, { internal: true });
    }
    const detail = await t.call(null, 'GET', `/voting/polls/${poll}`);
    expect(detail.body.results.votes).toBe(3);
    expect(detail.body.results.unverifiable).toBe(3);
    const signer = await signerFromKeyPair(await generateDeviceKey());
    const forged = await createRecord(
      'vote',
      { poll, choices: [{ option: 'a' }], ballot: 'demo-lístek-podvrh' },
      { instance: 'beroun', author: signer.key, signer, now: new Date(t.service.now()) },
    );
    await expect(t.service.ingest(forged)).rejects.toThrow();
  });
});

describe('pravidla vyhlášení', () => {
  it('vyžaduje datum odpovědi, zakazuje stupeň pod bydlí v obci a druhou otázku týdne', async () => {
    const t = await setup();
    await expect(t.announce({ respondBy: undefined })).rejects.toThrow(/do kdy instituce odpoví/);
    await expect(
      t.announce({ eligibility: { minTier: 'visitor', instances: ['beroun'] } }),
    ).rejects.toThrow(/nehlasují/);
    await t.announce({ kind: 'weekly' });
    await expect(t.announce({ kind: 'weekly', title: 'Druhá' })).rejects.toThrow(/jen jedna/);
  });

  it('regionální hlasování: hlasují lidé obou obcí a výsledek jde i po městech', async () => {
    const t = await setup();
    const poll = await t.announce({
      kind: 'regional',
      eligibility: { minTier: 'resident', instances: ['beroun', 'kralovy-dvur'] },
    });
    const berounan = await t.voter('Berounák');
    const kdPerson = await testPerson(t.service, 'Dvůr');
    await grantTier(t.service, kdPerson.identity, 'citizen', 'kralovy-dvur');
    const third = await t.voter('Třetí');
    await t.service.ingest((await t.vote(berounan, poll, 'a')).record!);
    const kd = await t.vote(kdPerson, poll, 'b', 'kralovy-dvur');
    expect(kd.taken.status).toBe(201);
    await t.service.ingest(kd.record!);
    await t.service.ingest((await t.vote(third, poll, 'a')).record!);
    t.clock.advance(2 * DAY);
    const detail = await t.call(null, 'GET', `/voting/polls/${poll}`);
    expect(detail.body.results.byInstance.beroun.votes).toBe(2);
    expect(detail.body.results.byInstance['kralovy-dvur'].votes).toBe(1);
    expect(detail.body.results.votes).toBe(3);
    // The poll is listed in both towns.
    const inKd = await t.call(null, 'GET', '/voting/polls?instance=kralovy-dvur');
    expect(inKd.body.polls.map((p: { hash: string }) => p.hash)).toContain(poll);
  });
});

describe('závazky a dluhy s hodinami', () => {
  it('po termínu bez závazku je dluh, zapsáním zmizí', async () => {
    const t = await setup();
    const poll = await t.announce();
    const debts = async () => (await t.call(null, 'GET', '/voting/debts?instance=beroun')).body;
    let mine = (await debts()).institutions.find((i: { id: string }) => i.id === t.institution);
    expect(mine.open).toBe(1);
    expect(mine.overdue).toBe(0);
    t.clock.advance(3 * DAY);
    mine = (await debts()).institutions.find((i: { id: string }) => i.id === t.institution);
    expect(mine.overdue).toBe(1);
    expect((await t.call(null, 'GET', `/voting/polls/${poll}`)).body.debt).toBe('overdue');
    const record = await t.admin.sign(
      'commitment',
      { subject: poll, text: 'Lavičky budou.', status: 'planned' },
      { actingFor: t.institution },
    );
    await t.service.ingest(record);
    mine = (await debts()).institutions.find((i: { id: string }) => i.id === t.institution);
    expect(mine.overdue).toBe(0);
    expect(mine.fulfilled).toBe(1);
    expect((await t.call(null, 'GET', `/voting/polls/${poll}`)).body.debt).toBe('fulfilled');
  });

  it('závazek smí zapsat jen instituce, která hlasování vyhlásila', async () => {
    const t = await setup();
    const poll = await t.announce();
    const other = await testPerson(t.service, 'Cizí');
    await grantTier(t.service, other.identity, 'citizen');
    const otherInstitution = await testInstitution(t.service, other.identity, {
      name: 'Jiný odbor',
      kind: 'department',
    });
    const record = await other.sign(
      'commitment',
      { subject: poll, text: 'Já to udělám.', status: 'planned' },
      { actingFor: otherInstitution },
    );
    await expect(t.service.ingest(record)).rejects.toThrow(/která ho vyhlásila/);
  });
});

describe('návrhy občanů', () => {
  it('podpisy se počítají po jednom na člověka, od prahu běží lhůta, bez odpovědi je dluh', async () => {
    const t = await setup();
    const author = await t.voter('Autor', 'citizen');
    const proposalRecord = await author.sign('proposal', {
      title: 'Pítko',
      text: 'Chybí tu voda.',
    });
    const proposal = (await t.service.ingest(proposalRecord)).item.hash;
    const sign = async (person: TestPerson) =>
      t.service.ingest(await person.sign('proposalSignature', { proposal }));

    await expect(sign(author)).rejects.toThrow(/Svůj vlastní návrh/);
    const first = await t.voter('Jedna');
    await sign(first);
    t.clock.advance(1);
    await expect(sign(first)).rejects.toThrow(/už jsi podpořil/);
    let detail = (await t.call(null, 'GET', `/voting/proposals/${proposal}`)).body;
    expect(detail.signatures).toBe(1);
    expect(detail.reachedAt).toBeNull();
    expect(detail.debt).toBe('none');
    await sign(await t.voter('Dvě'));
    t.clock.advance(1000);
    await sign(await t.voter('Tři'));
    detail = (await t.call(null, 'GET', `/voting/proposals/${proposal}`)).body;
    expect(detail.reachedAt).not.toBeNull();
    expect(Date.parse(detail.answerBy) - Date.parse(detail.reachedAt)).toBe(10 * 60 * 1000);
    expect(detail.debt).toBe('open');
    t.clock.advance(11 * 60 * 1000);
    expect((await t.call(null, 'GET', `/voting/proposals/${proposal}`)).body.debt).toBe('overdue');
    const debts = (await t.call(null, 'GET', '/voting/debts?instance=beroun')).body;
    expect(
      debts.institutions
        .flatMap((i: any) => i.entries)
        .some((e: any) => e.hash === proposal && e.state === 'overdue'),
    ).toBe(true);
    await t.service.ingest(
      await t.admin.sign(
        'commitment',
        { subject: proposal, text: 'Pítko bude.', status: 'planned' },
        { actingFor: t.institution },
      ),
    );
    expect((await t.call(null, 'GET', `/voting/proposals/${proposal}`)).body.debt).toBe(
      'fulfilled',
    );
  });
});

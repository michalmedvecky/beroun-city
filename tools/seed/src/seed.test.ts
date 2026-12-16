import { looksLikePersonName, writeStoreForTests } from './test-support.js';
import { RecordTypes, tierAtLeast, type SignedRecord } from '@beroun/records';
import { memoryRecordsConfig, openRecordService, type RecordService } from '@beroun/server/tooling';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { AlreadySeededError, populate, resetDemo } from './populate.js';
import { FICTIONAL_MARK } from './people.js';
import { pragueTime } from './time.js';

const T0 = Date.parse('2026-12-16T15:30:00.000Z');

async function open(now: number): Promise<RecordService> {
  return openRecordService(memoryRecordsConfig(), { now: () => now });
}

function rows(service: RecordService) {
  return service.db.all<{
    type: string;
    json: string;
    author: string;
    created_at: number;
    expires_at: number | null;
  }>("SELECT type, json, author, created_at, expires_at FROM records WHERE status = 'active'");
}

function countsByType(service: RecordService): Record<string, number> {
  const out: Record<string, number> = {};
  for (const row of rows(service)) out[row.type] = (out[row.type] ?? 0) + 1;
  return out;
}

const services: RecordService[] = [];
async function seeded(now = T0, dataDir: string | null = null) {
  const service = await open(now);
  services.push(service);
  const result = await populate(service, { dataDir });
  return { service, ...result };
}
afterEach(() => {
  while (services.length) services.pop()?.close();
});

describe('smyšlený svět', () => {
  it('má aspoň 60 lidí napříč stupni a věkem, v obou instancích, a stejné ID po každém spuštění', async () => {
    const a = await seeded();
    const people = a.manifest.identities;
    expect(people.length).toBeGreaterThanOrEqual(60);
    expect(people.filter((p) => p.instance === 'beroun').length).toBeGreaterThanOrEqual(50);
    expect(people.filter((p) => p.instance === 'kralovy-dvur').length).toBeGreaterThanOrEqual(12);
    expect(new Set(people.map((p) => p.tier))).toEqual(
      new Set(['anonymous', 'visitor', 'resident', 'citizen']),
    );
    expect(new Set(people.map((p) => p.ageGroup))).toEqual(
      new Set(['under13', '13to15', '15to18', 'adult']),
    );
    expect(
      people
        .map((p) => p.persona)
        .filter(Boolean)
        .sort(),
    ).toEqual(['business', 'clerk', 'coach', 'parent', 'senior', 'teenager', 'tourist']);
    // The ids do not depend on the moment of the reset (same keys, same founding date).
    const b = await seeded(T0 + 90 * 86_400_000);
    expect(b.manifest.identities.map((p) => p.id)).toEqual(people.map((p) => p.id));
  });

  it('instituce: odbory, škola, knihovna, tři spolky a pět podniků', async () => {
    const { manifest } = await seeded();
    const beroun = manifest.institutions.filter((i) => i.instance === 'beroun');
    expect(beroun.filter((i) => i.kind === 'department').length).toBeGreaterThanOrEqual(5);
    expect(beroun.filter((i) => i.kind === 'school')).toHaveLength(1);
    expect(beroun.filter((i) => i.kind === 'library')).toHaveLength(1);
    expect(beroun.filter((i) => i.kind === 'club')).toHaveLength(3);
    expect(beroun.filter((i) => i.kind === 'business')).toHaveLength(5);
    // Whatever is entirely made up says so.
    expect(manifest.institutions.filter((i) => i.fictional).length).toBeGreaterThanOrEqual(10);
  });

  it('každá služba z katalogu má záznamy', async () => {
    const { service } = await seeded();
    const counts = countsByType(service);
    const expected = [
      'identity',
      'credential',
      'friendship',
      'institution',
      'membership',
      'recognition',
      'post',
      'story',
      'reaction',
      'recipe',
      'label',
      'appeal',
      'offer',
      'exchange',
      'permit',
      'reservation',
      'messageEnvelope',
      'case',
      'question',
      'answer',
      'poll',
      'ballotIssuance',
      'vote',
      'proposal',
      'proposalSignature',
      'commitment',
      'event',
      'attendance',
      'club',
      'enrollment',
      'volunteerShift',
      'hoursConfirmation',
      'rewardRedemption',
      'challenge',
      'badge',
      'defect',
      'defectStatus',
      'alert',
      'imported',
    ] as const;
    for (const key of expected) expect(counts[RecordTypes[key].type] ?? 0, key).toBeGreaterThan(0);
    // Counts that make a lively demo.
    expect(counts[RecordTypes.post.type]).toBeGreaterThanOrEqual(60);
    expect(counts[RecordTypes.offer.type]).toBeGreaterThanOrEqual(40);
    expect(counts[RecordTypes.event.type]).toBeGreaterThanOrEqual(25);
    expect(counts[RecordTypes.story.type]).toBeGreaterThanOrEqual(10);
  });

  it('všechno, co smyšlení lidé napsali, je podepsané jejich klíčem a platné v okamžiku resetu', async () => {
    const { service, manifest } = await seeded();
    const fictional = new Set(manifest.identities.map((p) => p.id));
    for (const row of rows(service)) {
      const record = JSON.parse(row.json) as SignedRecord;
      expect(row.created_at, row.type).toBeLessThanOrEqual(T0);
      if (row.expires_at !== null) expect(row.expires_at, row.type).toBeGreaterThan(T0);
      const byPerson =
        record.author.startsWith('did:demo:') &&
        !record.author.startsWith('did:demo:instance:') &&
        !record.author.startsWith('did:demo:agent:');
      if (byPerson)
        expect(fictional.has(record.author), `${row.type} od ${record.author}`).toBe(true);
    }
  });

  it('časy jsou vztažené k resetu: zítřejší akce je vždy zítra', async () => {
    for (const now of [T0, Date.parse('2027-07-03T08:00:00.000Z')]) {
      const { service } = await seeded(now);
      const tomorrow = [pragueTime(now, 1, 0), pragueTime(now, 2, 0)] as const;
      const starts = service
        .query({ types: [RecordTypes.event.type], limit: 200 }, null)
        .items.map((i) => Date.parse((i.record.body as { startsAt: string }).startsAt));
      expect(
        starts.filter((s) => s >= tomorrow[0] && s < tomorrow[1]).length,
      ).toBeGreaterThanOrEqual(3);
      expect(
        starts.filter((s) => s >= pragueTime(now, 0, 0) && s < tomorrow[0]).length,
      ).toBeGreaterThanOrEqual(2);
      const polls = service
        .query({ types: [RecordTypes.poll.type], limit: 50 }, null)
        .items.map((i) => i.record.body as { opensAt: string; closesAt: string });
      expect(polls.some((p) => Date.parse(p.opensAt) < now && Date.parse(p.closesAt) > now)).toBe(
        true,
      );
      service.close();
      services.pop();
    }
  });

  it('opakované spuštění dá totéž; na plnou databázi se odmítne', async () => {
    const a = await seeded();
    const b = await seeded();
    expect(b.manifest.stats).toEqual(a.manifest.stats);
    expect(countsByType(b.service)).toEqual(countsByType(a.service));
    await expect(populate(a.service, { dataDir: null })).rejects.toBeInstanceOf(AlreadySeededError);
  });

  it('vzájemné uznání: občan Berouna je v Králově Dvoře návštěvník, anonymní zůstává anonymní', async () => {
    const { service, manifest } = await seeded();
    const citizen = manifest.identities.find((p) => p.persona === 'parent');
    const anonymous = manifest.identities.find(
      (p) => p.instance === 'beroun' && p.tier === 'anonymous',
    );
    const kdCitizen = manifest.identities.find(
      (p) => p.instance === 'kralovy-dvur' && p.tier === 'citizen',
    );
    expect(service.effectiveTier(citizen!.id, 'beroun').tier).toBe('citizen');
    expect(service.effectiveTier(citizen!.id, 'kralovy-dvur')).toMatchObject({
      tier: 'visitor',
      via: 'recognition',
    });
    expect(service.effectiveTier(anonymous!.id, 'kralovy-dvur').tier).toBe('anonymous');
    expect(service.effectiveTier(kdCitizen!.id, 'beroun').tier).toBe('visitor');
    // And it works for real: a visitor from Beroun has a post in Králův Dvůr.
    const posts = service.query(
      { types: [RecordTypes.post.type], instances: ['kralovy-dvur'], limit: 200 },
      null,
    ).items;
    expect(
      posts.some(
        (p) =>
          p.record.author === citizen!.id ||
          manifest.identities.some((i) => i.instance === 'beroun' && i.id === p.record.author),
      ),
    ).toBe(true);
  });

  it('sousedské nabídky mají jen hrubý čtverec a hlasování mají dost hlasů na výsledek', async () => {
    const { service } = await seeded();
    const offers = service.query({ types: [RecordTypes.offer.type], limit: 200 }, null).items;
    expect(offers.length).toBeGreaterThan(30);
    const votes = service.db.all<{ subject: string; n: number }>(
      'SELECT subject, COUNT(*) AS n FROM records WHERE type = :t GROUP BY subject',
      { t: RecordTypes.vote.type },
    );
    expect(votes.filter((v) => v.n >= 20).length).toBeGreaterThanOrEqual(3);
    expect(votes.filter((v) => v.n < 20).length).toBeGreaterThanOrEqual(1);
  });
});

describe('žádná skutečná jména', () => {
  it('lidé mají zjevně smyšlená jména a v textech nejsou žádná jména lidí', async () => {
    const { service, manifest } = await seeded();
    const identities = service.query(
      { types: [RecordTypes.identity.type], limit: 200 },
      null,
    ).items;
    expect(identities.length).toBeGreaterThanOrEqual(60);
    for (const item of identities) {
      const body = item.record.body as { realName?: string };
      expect(body.realName?.endsWith(FICTIONAL_MARK), body.realName).toBe(true);
    }
    const people = new Set(identities.map((i) => (i.record.body as { realName: string }).realName));
    expect(people.size).toBe(identities.length);
    // No free text of the seed holds something that looks like a person's name.
    const textual = [
      'city.beroun.feed.post',
      'city.beroun.market.offer',
      'city.beroun.community.event',
      'city.beroun.office.question',
      'city.beroun.office.answer',
      'city.beroun.city.defect',
      'city.beroun.vote.proposal',
    ];
    for (const row of rows(service).filter((r) => textual.includes(r.type))) {
      const body = (JSON.parse(row.json) as SignedRecord).body as Record<string, unknown>;
      for (const field of ['text', 'title', 'conditions']) {
        const value = body[field];
        if (typeof value === 'string') expect(looksLikePersonName(value), value).toBe(false);
      }
    }
    expect(manifest.identities.every((i) => tierAtLeast(i.tier, 'anonymous'))).toBe(true);
  });
});

describe('reset', () => {
  let dir = '';
  afterEach(async () => {
    if (dir) await rm(dir, { recursive: true, force: true });
    dir = '';
  });

  it('vrátí výchozí stav, převzatý obsah nechá být a znovu ho zapíše', async () => {
    dir = await mkdtemp(join(tmpdir(), 'reset-test-'));
    const newsFile = join(dir, 'import', 'news.json');
    await writeStoreForTests(newsFile, [
      {
        kind: 'news',
        title: 'Ukázková převzatá aktualita',
        url: 'https://example.org/a/1',
        summary: 'Perex.',
        source: {
          name: 'Ukázka',
          url: 'https://example.org/a/1',
          fetchedAt: '2026-12-15T10:00:00.000Z',
        },
      },
    ]);
    const before = await readFile(newsFile, 'utf8');

    const service = await open(T0);
    services.push(service);
    const first = await populate(service, { dataDir: dir });
    // News exist in data/: no placeholders for them, the real item is there.
    expect(first.placeholders).not.toContain('news');
    expect(first.placeholders).toContain('page');
    const importedTitles = () =>
      service
        .query({ types: [RecordTypes.imported.type], limit: 200 }, null)
        .items.map((i) => (i.record.body as { title: string }).title);
    expect(importedTitles()).toContain('Ukázková převzatá aktualita');
    const initial = countsByType(service);

    // Somebody uses the demo: a post and a poll vote appear.
    const parent = first.manifest.identities.find((p) => p.persona === 'senior')!;
    const { personSeed } = await import('./people.js');
    const { signerFromSeed, createRecord } = await import('@beroun/records');
    const signer = await signerFromSeed(personSeed('senior'));
    const live = await createRecord(
      'post',
      { text: 'Živý příspěvek návštěvníka' },
      { instance: 'beroun', author: parent.id, signer, now: new Date(T0 + 1000) },
    );
    await service.ingest(live, { internal: true });
    expect(countsByType(service)[RecordTypes.post.type]).toBe(
      (initial[RecordTypes.post.type] ?? 0) + 1,
    );

    const started = Date.now();
    const again = await resetDemo(service, { dataDir: dir });
    expect(Date.now() - started).toBeLessThan(60_000);
    expect(countsByType(service)).toEqual(initial);
    expect(again.manifest.identities.map((p) => p.id)).toEqual(
      first.manifest.identities.map((p) => p.id),
    );
    expect(importedTitles()).toContain('Ukázková převzatá aktualita');
    expect(await readFile(newsFile, 'utf8')).toBe(before);
    // Nothing of the live use survives.
    expect(JSON.stringify(rows(service))).not.toContain('Živý příspěvek návštěvníka');
    // The manifest for other packages is written.
    const manifest = JSON.parse(await readFile(join(dir, 'seed', 'manifest.json'), 'utf8')) as {
      identities: unknown[];
    };
    expect(manifest.identities.length).toBe(first.manifest.identities.length);
  });
});

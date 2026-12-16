import { createSignedCode, RecordTypes, type BodyOf } from '@beroun/records';
import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { memoryRecordsConfig } from '../../config.js';
import { grantTier, testInstitution, testPerson, testService } from '../../records/testing.js';
import { feedRoutes, type FeedContextResponse } from './index.js';
import { matchRule } from './moderation-stub.js';
import { moderatorRoutes } from '../moderator/index.js';
import { wordListClassifier } from '../moderator/classify.js';

async function setup() {
  const { service } = await testService();
  const ctx = {
    config: { accessCode: 'x', port: 0, webDistDir: null, records: memoryRecordsConfig() },
    records: service,
  };
  const app = new Hono()
    .route('/api/feed', feedRoutes(ctx))
    // Labels come from the moderator of package 12; without a key it uses this word list.
    .route('/api/moderator', moderatorRoutes(ctx, { classifier: wordListClassifier() }));
  return { service, app };
}

describe('zástupka moderátora', () => {
  it('pozná slova ze seznamu i bez diakritiky a nechá ostatní být', () => {
    expect(matchRule('Ty jsi ale Idiot')?.value).toBe('insult');
    expect(matchRule('zabiju tě')?.value).toBe('threat');
    expect(matchRule('Jaký krásný den na Berounce')).toBeNull();
    expect(matchRule('Zítra je akce, přijďte')).toBeNull();
  });

  it('vydá štítek moderátora k příspěvku a příběhu s urážkou, k čistému ne', async () => {
    const { service } = await setup();
    const person = await testPerson(service, 'Liška');
    await grantTier(service, person.identity, 'visitor');
    const bad = await service.ingest(await person.sign('post', { text: 'Ty debile' }));
    const good = await service.ingest(await person.sign('post', { text: 'Ahoj všichni' }));
    const story = await service.ingest(await person.sign('story', { text: 'idiot' }));
    await new Promise((resolve) => setTimeout(resolve, 50));
    const labels = service.query({ types: [RecordTypes.label.type] }, null).items;
    const valueOf = (hash: string) =>
      labels.find((l) => (l.record.body as BodyOf<'label'>).subject === hash)?.record.body as
        | BodyOf<'label'>
        | undefined;
    expect(valueOf(bad.item.hash)?.value).toBe('insult');
    expect(valueOf(story.item.hash)?.value).toBe('insult');
    // A clean post gets "ok" (the reader's app shows nothing for it).
    expect(valueOf(good.item.hash)?.value).toBe('ok');
    const label = labels.find((l) => (l.record.body as BodyOf<'label'>).subject === bad.item.hash);
    expect(label?.record.author).toBe('did:demo:agent:moderator');
    expect((label?.record.body as BodyOf<'label'>).reason).toBeTruthy();
  });
});

describe('/api/feed/context', () => {
  it('vrátí instituce s nadřazenou, stupně autorů, kámoše a kámoše kámošů', async () => {
    const { service, app } = await setup();
    const me = await testPerson(service, 'Já');
    const friend = await testPerson(service, 'Kámoš');
    const fof = await testPerson(service, 'Kámoš kámoše');
    const tourist = await testPerson(service, 'Turista');
    for (const p of [me, friend, fof]) await grantTier(service, p.identity, 'citizen');
    await grantTier(service, tourist.identity, 'visitor');
    const befriend = async (a: typeof me, b: typeof me) => {
      const code = (p: typeof me) =>
        createSignedCode('friend', { identity: p.identity }, p.signer, {
          ttlSeconds: 120,
          now: new Date(service.now()),
        });
      await service.ingest(await a.sign('friendship', { friend: b.identity, code: await code(b) }));
      await service.ingest(await b.sign('friendship', { friend: a.identity, code: await code(a) }));
    };
    await befriend(me, friend);
    await befriend(friend, fof);
    const orgId = await testInstitution(service, me.identity, {
      name: 'Knihovna',
      kind: 'library',
    });
    await service.ingest(await tourist.sign('post', { text: 'Zdravím z výletu' }));
    await service.ingest(await me.sign('post', { text: 'Za knihovnu' }, { actingFor: orgId }));

    const res = await app.request(
      `/api/feed/context?instance=beroun&identity=${encodeURIComponent(me.identity)}`,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as FeedContextResponse;
    expect(body.institutions.map((i) => i.name)).toContain('Knihovna');
    expect(body.institutions.find((i) => i.id === orgId)?.kind).toBe('library');
    expect(body.tiers[tourist.identity]).toBe('visitor');
    expect(body.tiers[me.identity]).toBe('citizen');
    expect(body.friends).toEqual([friend.identity]);
    expect(body.friendsOfFriends).toEqual([{ identity: fof.identity, via: friend.identity }]);
  });
});

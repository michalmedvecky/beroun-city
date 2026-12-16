import { agentDid, RecordTypes, type BodyOf } from '@beroun/records';
import { Hono } from 'hono';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { memoryRecordsConfig } from '../../config.js';
import { grantTier, testInstitution, testPerson, testService } from '../../records/testing.js';
import { createOpenAiClient } from '../assistant/ai.js';
import { readAiConfig, type AiConfig } from '../assistant/config.js';
import { startFakeOpenAi, type FakeOpenAi } from '../assistant/fake-openai.js';
import { setAiServices } from '../assistant/services.js';
import { noClassifier, openAiClassifier, wordListClassifier, type Classifier } from './classify.js';
import { appealsOf, Moderator, moderatorRoutes } from './index.js';

let fake: FakeOpenAi;
beforeEach(async () => {
  fake = await startFakeOpenAi();
});
afterEach(async () => {
  await fake.close();
});

async function setup(
  make: (cfg: AiConfig, services: ReturnType<typeof setAiServices>) => Classifier,
  overrides: Partial<AiConfig> = {},
) {
  const { service, clock } = await testService();
  const cfg: AiConfig = {
    ...readAiConfig({}),
    apiKey: 'sk-fake-moderator-key',
    baseURL: fake.url,
    timeoutMs: 5000,
    ...overrides,
  };
  const client = createOpenAiClient(cfg, { OPENAI_REASONING_EFFORT: '' });
  const services = setAiServices(service, cfg, client);
  const classifier = make(cfg, services);
  const ctx = {
    config: { accessCode: 'x', port: 0, webDistDir: null, records: memoryRecordsConfig() },
    records: service,
  };
  const app = new Hono().route(
    '/api/moderator',
    moderatorRoutes(ctx, { classifier, timer: false }),
  );
  const moderator = new Moderator(service, classifier);
  const author = await testPerson(service, 'Autor');
  await grantTier(service, author.identity, 'visitor');
  const post = async (text: string, visibility: 'public' | 'encrypted' = 'public') =>
    service.ingest(
      await author.sign(
        'post',
        { text },
        visibility === 'encrypted' ? { visibility: 'encrypted', audience: [author.identity] } : {},
      ),
    );
  const labels = (subject: string) =>
    service.query({ types: [RecordTypes.label.type], subject }, null).items.map((l) => ({
      hash: l.hash,
      author: l.record.author,
      ...(l.record.body as BodyOf<'label'>),
    }));
  const queued = () => service.db.all<{ hash: string }>('SELECT hash FROM moderator_queue');
  return { service, clock, app, moderator, author, post, labels, queued };
}

describe('moderátor s podvrženým API', () => {
  it('vydá podepsaný štítek podle moderačního rozhraní, obsah nemění', async () => {
    const env = await setup((cfg, s) => openAiClassifier(s.client!, cfg, s.budget));
    fake.moderate = (input) => ({
      flagged: input.includes('zmlátím'),
      categories: { 'harassment/threatening': true },
    });
    fake.respond = () => ({ text: '{"value":"ok","reason":"nic"}' });
    const bad = await env.post('Zítra tě zmlátím');
    const good = await env.post('Na náměstí jsou trhy');
    await env.moderator.runOnce();
    const [label] = env.labels(bad.item.hash);
    expect(label?.value).toBe('threat');
    expect(label?.author).toBe(agentDid('moderator'));
    expect(label?.reason).toMatch(/AI moderátor/);
    expect(label?.model).toContain('omni-moderation-fake');
    expect(env.labels(good.item.hash)[0]?.value).toBe('ok');
    // The post itself is unchanged and still readable.
    const read = env.service.get(bad.item.hash, null);
    expect(read && 'record' in read && (read.record.body as BodyOf<'post'>).text).toBe(
      'Zítra tě zmlátím',
    );
  });

  it('podle pravidel platformy označí politickou propagaci', async () => {
    const env = await setup((cfg, s) => openAiClassifier(s.client!, cfg, s.budget));
    fake.respond = () => ({ text: '{"value":"political","reason":"Volební agitace pro stranu."}' });
    const post = await env.post('Volte Stranu pokroku, jedině my!');
    await env.moderator.runOnce();
    expect(env.labels(post.item.hash)[0]?.value).toBe('political');
    const call = fake.requests.find((r) => r.path.endsWith('/responses'));
    expect(String((call?.body as { input: string }).input)).toContain('<prispevek>');
  });

  it('při výpadku API zůstane příspěvek vidět a čeká ve frontě, pak se doběhne', async () => {
    const env = await setup((cfg, s) => openAiClassifier(s.client!, cfg, s.budget));
    fake.moderate = () => ({ flagged: false, status: 503 });
    const post = await env.post('Ahoj sousedi');
    await env.moderator.runOnce();
    expect(env.labels(post.item.hash)).toHaveLength(0);
    expect(env.queued().map((q) => q.hash)).toContain(post.item.hash);
    expect(env.service.get(post.item.hash, null)).toMatchObject({ hash: post.item.hash });
    const status = (await (await env.app.request('/api/moderator/status')).json()) as {
      queue: { count: number };
    };
    expect(status.queue.count).toBeGreaterThanOrEqual(0);
    // The API is back; after the pause the queue moves on.
    fake.moderate = () => ({ flagged: false });
    fake.respond = () => ({ text: '{"value":"ok","reason":"nic"}' });
    env.clock.advance(60_000);
    await env.moderator.runOnce();
    expect(env.labels(post.item.hash)[0]?.value).toBe('ok');
    expect(env.queued()).toHaveLength(0);
  });

  it('po vyčerpání stropu pravidla platformy neposuzuje (žádné placené volání)', async () => {
    const env = await setup((cfg, s) => openAiClassifier(s.client!, cfg, s.budget), {
      dailyBudgetUsd: 0,
    });
    const post = await env.post('Ahoj sousedi');
    await env.moderator.runOnce();
    expect(fake.requests.filter((r) => r.path.endsWith('/responses'))).toHaveLength(0);
    expect(env.labels(post.item.hash)[0]?.reason).toContain('strop');
  });

  it('neveřejné a šifrované příspěvky nečte', async () => {
    const env = await setup(() => wordListClassifier());
    await env.post('Ty debile', 'encrypted');
    await env.moderator.runOnce();
    expect(env.queued()).toHaveLength(0);
    expect(env.service.query({ types: [RecordTypes.label.type] }, null).items).toHaveLength(0);
  });

  it('bez klíče a s vypnutou zástupkou příspěvky jen čekají', async () => {
    const env = await setup(() => noClassifier());
    const post = await env.post('Ty debile');
    await env.moderator.runOnce();
    expect(env.labels(post.item.hash)).toHaveLength(0);
    expect(env.queued().map((q) => q.hash)).toContain(post.item.hash);
  });
});

describe('odvolání', () => {
  it('projde celé: štítek, odvolání, člověk z úřadu štítek zruší, cizí člověk nesmí', async () => {
    const env = await setup(() => wordListClassifier());
    const post = await env.post('Ten rozhodčí je debil');
    await env.moderator.runOnce();
    const [label] = env.labels(post.item.hash);
    expect(label?.value).toBe('insult');
    await env.service.ingest(
      await env.author.sign('appeal', { label: label!.hash, text: 'Byl to žert.' }),
    );

    let [view] = appealsOf(env.service, 'beroun');
    expect(view?.appeal.text).toBe('Byl to žert.');
    expect(view?.label.byAgent).toBe(true);
    expect(view?.subject?.text).toBe('Ten rozhodčí je debil');
    expect(view?.decision).toBeNull();

    // A person without the role may not decide.
    const stranger = await testPerson(env.service, 'Cizí');
    await grantTier(env.service, stranger.identity, 'citizen');
    await expect(
      env.service.ingest(
        await stranger.sign('label', {
          subject: post.item.hash,
          value: 'ok',
          negates: label!.hash,
        }),
      ),
    ).rejects.toThrow();

    const clerk = await testPerson(env.service, 'Moderátorka');
    await grantTier(env.service, clerk.identity, 'citizen');
    const office = await testInstitution(env.service, clerk.identity, {
      name: 'Městský úřad',
      kind: 'office',
    });
    // Cancelling a label of another post is refused.
    const other = await env.post('Jiný příspěvek');
    await env.moderator.runOnce();
    const otherLabel = env.labels(other.item.hash)[0];
    await expect(
      env.service.ingest(
        await clerk.sign(
          'label',
          { subject: post.item.hash, value: 'ok', negates: otherLabel!.hash },
          { actingFor: office },
        ),
      ),
    ).rejects.toThrow(/téhož příspěvku/);

    await env.service.ingest(
      await clerk.sign(
        'label',
        {
          subject: post.item.hash,
          value: 'ok',
          negates: label!.hash,
          reason: 'Člověk s rolí moderátora po odvolání: žert, ne urážka.',
        },
        { actingFor: office },
      ),
    );
    [view] = appealsOf(env.service, 'beroun');
    expect(view?.decision?.cancels).toBe(true);
    const response = (await (
      await env.app.request('/api/moderator/appeals?instance=beroun')
    ).json()) as { appeals: unknown[] };
    expect(response.appeals).toHaveLength(1);
  });

  it('pravidla a model jsou veřejné', async () => {
    const env = await setup(() => wordListClassifier());
    const rules = (await (await env.app.request('/api/moderator/rules')).json()) as {
      rules: { value: string }[];
      version: string;
      mode: string;
    };
    expect(rules.rules.map((r) => r.value)).toEqual(
      expect.arrayContaining(['ok', 'hide', 'political', 'notForKids']),
    );
    expect(rules.version).toBeTruthy();
    expect(rules.mode).toBe('wordList');
  });
});

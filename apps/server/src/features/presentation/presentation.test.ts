/**
 * Package 14: the display shows only public parts, the operator's delegation
 * stops and restarts writes, the reset brings the world back and characters
 * of the role switcher get friends from the fictional world.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSignedCode, RecordTypes, type RecordItem } from '@beroun/records';
import { afterEach, describe, expect, it } from 'vitest';
import { ACCESS_COOKIE, accessToken } from '../../access.js';
import { createApp } from '../../app.js';
import { memoryRecordsConfig } from '../../config.js';
import { openRecordService } from '../../records/index.js';
import { grantTier, testPerson, type TestPerson } from '../../records/testing.js';
import { SERVER_FEATURES, type ServerFeature } from '../registry.js';
import { presentationRoutes } from './index.js';

const accessCode = 'test-code';
const presenterCode = 'presenter-test';
const cookie = `${ACCESS_COOKIE}=${accessToken(accessCode)}`;
const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

async function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'presentation-'));
  dirs.push(dir);
  const config = memoryRecordsConfig({ dataDir: dir });
  const service = await openRecordService(config);
  // All features of the server, so that the reset meets every ingest hook of the demo.
  const features: ServerFeature[] = SERVER_FEATURES.map((feature) =>
    feature.id === 'presentation'
      ? {
          ...feature,
          routes: (ctx) => presentationRoutes(ctx, { presenterCode, publicUrl: null }, {}),
        }
      : feature,
  );
  const app = createApp(
    { accessCode, port: 0, webDistDir: null, records: config },
    { records: service, features },
  );
  let presenterCookie = '';
  const call = async (path: string, init: RequestInit & { who?: TestPerson } = {}) =>
    app.request(path, {
      ...init,
      headers: {
        Cookie: [cookie, presenterCookie].filter(Boolean).join('; '),
        'Content-Type': 'application/json',
        ...(init.who ? { Authorization: await init.who.auth() } : {}),
        ...(init.headers as Record<string, string>),
      },
    });
  const post = (path: string, body: unknown, who?: TestPerson) =>
    call(path, { method: 'POST', body: JSON.stringify(body), who });
  async function send(record: unknown) {
    const res = await post('/api/records', record);
    return { status: res.status, json: (await res.json()) as RecordItem & { message?: string } };
  }
  async function becomePresenter() {
    const res = await post('/api/presentation/presenter', { code: presenterCode });
    expect(res.status).toBe(200);
    presenterCookie = (res.headers.get('set-cookie') ?? '').split(';')[0] as string;
  }
  return { service, call, post, send, becomePresenter };
}

describe('presentation', () => {
  it('shows a private message on the display only as "a message was sent"', async () => {
    const { service, call, send } = await setup();
    const a = await testPerson(service, 'Alenka z dema');
    const b = await testPerson(service, 'Bohouš z dema');
    for (const p of [a, b]) await grantTier(service, p.identity, 'visitor');
    const before = (await (await call('/api/presentation/display/events')).json()) as {
      last: number;
    };
    const secret = 'Tajné heslo k trezoru je 1234';
    const sent = await send(
      await a.sign(
        'messageEnvelope',
        { conversation: 'c-test', encoding: 'plain', payload: secret },
        { visibility: 'private', audience: [b.identity] },
      ),
    );
    expect(sent.status).toBe(201);
    const posted = await send(await a.sign('post', { text: 'Ahoj Beroune' }));
    expect(posted.status).toBe(201);
    const res = await call(`/api/presentation/display/events?after=${before.last}`);
    const body = await res.text();
    expect(body).not.toContain(secret);
    expect(body).not.toContain('c-test');
    expect(body).not.toContain(b.identity);
    const { events } = JSON.parse(body) as { events: { kind: string; text: string }[] };
    const message = events.find((e) => e.kind === 'message');
    expect(message?.text).not.toContain('Alenka');
    expect(events.find((e) => e.kind === 'post')?.text).toContain('Alenka z dema');
  });

  it('stops writes when the operator loses the delegation and starts them with a new one', async () => {
    const { service, call, post, send, becomePresenter } = await setup();
    const a = await testPerson(service, 'Pisatel');
    await grantTier(service, a.identity, 'visitor');
    expect(
      (await post('/api/presentation/control/operator', { instance: 'beroun', action: 'revoke' }))
        .status,
    ).toBe(401);
    await becomePresenter();
    const revoked = await post('/api/presentation/control/operator', {
      instance: 'beroun',
      action: 'revoke',
    });
    expect(((await revoked.json()) as { active: boolean }).active).toBe(false);
    const refused = await send(await a.sign('post', { text: 'Teď to neprojde' }));
    expect(refused.status).toBe(503);
    // Reads keep working.
    expect((await call(`/api/records?type=${RecordTypes.post.type}`)).status).toBe(200);
    // The other city is not affected.
    expect(
      (await send(await a.sign('post', { text: 'Ve Dvoře ano' }, { instance: 'kralovy-dvur' })))
        .status,
    ).not.toBe(503);
    const trust = (await (await call('/api/presentation/trust?instance=beroun')).json()) as {
      operator: { active: boolean; revoked: { revocation: string } | null };
    };
    expect(trust.operator.active).toBe(false);
    expect(trust.operator.revoked?.revocation).toBeTruthy();
    await post('/api/presentation/control/operator', { instance: 'beroun', action: 'renew' });
    expect((await send(await a.sign('post', { text: 'Zase to jde' }))).status).toBe(201);
  });

  it('resets the world, raises the counter and settles a character with friends', async () => {
    const { service, call, post, becomePresenter } = await setup();
    await becomePresenter();
    const reset = await post('/api/presentation/control/reset', {});
    if (reset.status !== 200) console.log(await reset.text());
    expect(reset.status).toBe(200);
    const state = (await (await call('/api/presentation/state?device=testdevice01')).json()) as {
      epoch: number;
      inside: number;
    };
    expect(state.epoch).toBe(1);
    expect(state.inside).toBe(1);

    const parent = await testPerson(service, 'Maminka Hana');
    await grantTier(service, parent.identity, 'citizen');
    const settled = await post('/api/presentation/personas/settle', { persona: 'parent' }, parent);
    expect(settled.status).toBe(200);
    const { friends } = (await settled.json()) as {
      friends: { identity: string; code: string }[];
    };
    expect(friends.length).toBeGreaterThan(1);
    // The browser signs its half with the code it got.
    for (const friend of friends) {
      const res = await post(
        '/api/records',
        await parent.sign('friendship', { friend: friend.identity, code: friend.code }),
      );
      expect(res.status).toBe(201);
    }
    const listed = (await (await call(`/api/identity/friends/${parent.identity}`)).json()) as {
      friends: unknown[];
    };
    expect(listed.friends.length).toBe(friends.length);
    // Settling again changes nothing.
    const again = (await (
      await post('/api/presentation/personas/settle', { persona: 'parent' }, parent)
    ).json()) as { friends: unknown[] };
    expect(again.friends).toHaveLength(0);
    // A forged code is still refused for anyone else.
    const stranger = await testPerson(service, 'Cizí');
    await grantTier(service, stranger.identity, 'visitor');
    const forged = await createSignedCode(
      'friend',
      { identity: friends[0]?.identity },
      stranger.signer,
      { ttlSeconds: 60 },
    );
    const res = await post(
      '/api/records',
      await stranger.sign('friendship', { friend: friends[0]?.identity ?? '', code: forged }),
    );
    expect(res.status).toBe(403);
  });

  it('starts a weekly question and lists checks before the presentation', async () => {
    const { call, post, becomePresenter } = await setup();
    await becomePresenter();
    const weekly = await post('/api/presentation/control/weekly', {});
    expect(weekly.status).toBe(200);
    const alert = await post('/api/presentation/control/alert', {
      level: 'danger',
      title: 'Zkouška sirén',
      text: 'Jen zkouška.',
    });
    expect(alert.status).toBe(200);
    const cleared = (await (await post('/api/presentation/control/alert/clear', {})).json()) as {
      cleared: number;
    };
    expect(cleared.cleared).toBe(1);
    const checks = (await (await call('/api/presentation/preflight')).json()) as {
      checks: { id: string; status: string }[];
    };
    expect(checks.checks.find((c) => c.id === 'operator')?.status).toBe('ok');
    expect(checks.checks.find((c) => c.id === 'presenter')?.status).toBe('ok');
    const federation = (await (await call('/api/presentation/federation')).json()) as {
      instances: { id: string }[];
    };
    expect(federation.instances.map((i) => i.id)).toEqual(['beroun', 'kralovy-dvur']);
  });
});

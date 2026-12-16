import { toPoint } from '@beroun/records';
import { describe, expect, it, vi } from 'vitest';
import { ACCESS_COOKIE, accessToken } from '../../access.js';
import { createApp } from '../../app.js';
import { memoryRecordsConfig } from '../../config.js';
import { grantTier, testInstitution, testPerson, testService } from '../../records/testing.js';
import { readTodayConfig, tileOrigin } from './config.js';
import { todayRoutes } from './index.js';
import { PushHub, pushAlerts, pragueHour, type PushMessage } from './push.js';

const code = 'today-test';
const cookie = `${ACCESS_COOKIE}=${accessToken(code)}`;

async function setup() {
  const { service, clock } = await testService();
  const sent: { endpoint: string; message: PushMessage }[] = [];
  const sender = vi.fn(async (subscription: { endpoint: string }, message: PushMessage) => {
    sent.push({ endpoint: subscription.endpoint, message });
  });
  const config = readTodayConfig({ VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv' });
  const app = createApp(
    {
      accessCode: code,
      port: 0,
      webDistDir: null,
      records: memoryRecordsConfig({ dataDir: null }),
    },
    {
      records: service,
      features: [
        { id: 'today', path: 'today', routes: (ctx) => todayRoutes(ctx, { config, sender }) },
      ],
    },
  );
  return { service, clock, app, sent, sender };
}

async function visitor(service: Awaited<ReturnType<typeof testService>>['service']) {
  const person = await testPerson(service, 'Host');
  await grantTier(service, person.identity, 'visitor');
  return person;
}

describe('krizová upozornění a závady', () => {
  it('upozornění vydá člen odboru, člen spolku ne', async () => {
    const { service } = await setup();
    const clerk = await visitor(service);
    const coach = await visitor(service);
    const department = await testInstitution(service, clerk.identity, {
      name: 'Odbor dopravy',
      kind: 'department',
    });
    const club = await testInstitution(service, coach.identity, {
      name: 'Oddíl (ukázkový)',
      kind: 'club',
    });
    const body = { level: 'danger', title: 'Povodeň', text: 'Odejdi od řeky.' } as const;
    const ok = await service.ingest(await clerk.sign('alert', body, { actingFor: department }));
    expect(ok.item.hash).toBeTruthy();
    await expect(
      service.ingest(await coach.sign('alert', body, { actingFor: club })),
    ).rejects.toMatchObject({ status: 403 });
    // A person cannot issue it on their own either.
    await expect(service.ingest(await coach.sign('alert', body))).rejects.toMatchObject({
      status: 403,
    });
  });

  it('závada mimo Beroun se odmítne, v Berouně projde', async () => {
    const { service } = await setup();
    const person = await visitor(service);
    const good = await person.sign('defect', {
      kind: 'light',
      text: 'Nesvítí lampa.',
      location: toPoint(49.9639, 14.072),
    });
    expect((await service.ingest(good)).item.hash).toBeTruthy();
    const far = await person.sign('defect', {
      kind: 'light',
      text: 'Nesvítí lampa.',
      location: toPoint(50.08, 14.42),
    });
    await expect(service.ingest(far)).rejects.toMatchObject({ status: 403 });
  });

  it('stav závady zapíše jen člen instituce', async () => {
    const { service } = await setup();
    const author = await visitor(service);
    const clerk = await visitor(service);
    const department = await testInstitution(service, clerk.identity);
    const { item: defect } = await service.ingest(
      await author.sign('defect', {
        kind: 'road',
        text: 'Díra.',
        location: toPoint(49.9639, 14.072),
      }),
    );
    const status = { defect: defect.hash, status: 'accepted', text: 'Převzato.' } as const;
    await expect(service.ingest(await author.sign('defectStatus', status))).rejects.toMatchObject({
      status: 403,
    });
    expect(
      (await service.ingest(await clerk.sign('defectStatus', status, { actingFor: department })))
        .item.hash,
    ).toBeTruthy();
  });

  it('parkovací lístek má začátek před koncem a nejvýš 24 hodin', async () => {
    const { service } = await setup();
    const person = await visitor(service);
    const base = { zone: 'A', plate: '1AB 2345', amount: 40 };
    const t0 = Date.parse('2026-12-16T10:00:00.000Z');
    const iso = (ms: number) => new Date(ms).toISOString();
    await expect(
      service.ingest(
        await person.sign('parkingTicket', { ...base, startsAt: iso(t0), endsAt: iso(t0) }),
      ),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      service.ingest(
        await person.sign('parkingTicket', {
          ...base,
          startsAt: iso(t0),
          endsAt: iso(t0 + 25 * 3600_000),
        }),
      ),
    ).rejects.toMatchObject({ status: 400 });
    const ok = await service.ingest(
      await person.sign('parkingTicket', {
        ...base,
        startsAt: iso(t0),
        endsAt: iso(t0 + 3600_000),
      }),
    );
    expect(ok.item.record.visibility).toBe('private');
  });

  it('poplatky a průkazky psát smí až ten, kdo bydlí v Berouně', async () => {
    const { service } = await setup();
    const person = await visitor(service);
    await expect(
      service.ingest(await person.sign('feePayment', { fee: 'dog', period: '2026', amount: 200 })),
    ).rejects.toMatchObject({ status: 403 });
    await grantTier(service, person.identity, 'resident');
    expect(
      (
        await service.ingest(
          await person.sign('feePayment', { fee: 'dog', period: '2026', amount: 200 }),
        )
      ).item.hash,
    ).toBeTruthy();
  });
});

describe('konfigurace a push', () => {
  it('config vrací mapu a klíč, bez klíčů push vypnutý', async () => {
    const { app } = await setup();
    const res = await app.request('/api/today/config', { headers: { cookie } });
    const json = (await res.json()) as {
      map: { tileUrl: string | null; attribution: string };
      push: { enabled: boolean; publicKey: string | null };
    };
    expect(json.push).toEqual({ enabled: true, publicKey: 'pub' });
    expect(json.map.attribution).toContain('OpenStreetMap');
    expect(json.map.tileUrl).toBeNull();
    const { service } = await testService();
    const off = createApp(
      {
        accessCode: code,
        port: 0,
        webDistDir: null,
        records: memoryRecordsConfig({ dataDir: null }),
      },
      {
        records: service,
        features: [
          {
            id: 'today',
            path: 'today',
            routes: (ctx) => todayRoutes(ctx, { config: readTodayConfig({}), sender: null }),
          },
        ],
      },
    );
    const res2 = await off.request('/api/today/config', { headers: { cookie } });
    expect(((await res2.json()) as { push: unknown }).push).toEqual({
      enabled: false,
      publicKey: null,
    });
    const sub = await off.request('/api/today/push/subscribe', {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: '{}',
    });
    expect(sub.status).toBe(503);
  });

  it('přihlášku k upozorněním přijme jen úplnou', async () => {
    const { app } = await setup();
    const post = (body: unknown) =>
      app.request('/api/today/push/subscribe', {
        method: 'POST',
        headers: { cookie, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
    expect(
      (await post({ subscription: { endpoint: 'http://x' }, topics: ['alerts'] })).status,
    ).toBe(400);
    expect(
      (
        await post({
          subscription: { endpoint: 'https://push.example/abc', keys: { p256dh: 'a', auth: 'b' } },
          topics: ['alerts', 'morning'],
        })
      ).status,
    ).toBe(200);
  });

  it('nové krizové upozornění odešle push, ranní jednou denně, zaniklý odběr se smaže', async () => {
    const { service, clock } = await testService();
    const calls: { endpoint: string; message: PushMessage }[] = [];
    const sender = async (s: { endpoint: string }, message: PushMessage) => {
      if (s.endpoint.endsWith('gone')) throw Object.assign(new Error('gone'), { statusCode: 410 });
      calls.push({ endpoint: s.endpoint, message });
    };
    const hub = new PushHub(null, sender, clock.now);
    const keys = { p256dh: 'a', auth: 'b' };
    hub.subscribe({ endpoint: 'https://p.example/1', keys }, ['alerts', 'morning']);
    hub.subscribe({ endpoint: 'https://p.example/2', keys }, ['morning']);
    hub.subscribe({ endpoint: 'https://p.example/gone', keys }, ['alerts']);
    pushAlerts(service, hub);
    await service.signAs(
      { instance: 'beroun' },
      'alert',
      { level: 'warning', title: 'Pozor na led', text: 'Namrzá.' },
      { instance: 'beroun' },
    );
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]?.endpoint).toBe('https://p.example/1');
    expect(calls[0]?.message.title).toBe('Pozor: Pozor na led');
    expect(hub.count()).toBe(2);

    // 10:00 UTC is 11:00 in Prague in December, after the seventh hour.
    expect(pragueHour(clock.now())).toBe(11);
    expect(await hub.maybeSendMorning(7)).toBe(true);
    expect(await hub.maybeSendMorning(7)).toBe(false);
    expect(calls.filter((c) => c.message.tag === 'morning')).toHaveLength(2);
  });

  it('adresa dlaždic je jediný cizí hostitel a jde do CSP', async () => {
    expect(tileOrigin({})).toBeNull();
    expect(tileOrigin({ MAP_TILE_URL: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png' })).toBe(
      'https://tile.openstreetmap.org',
    );
    expect(tileOrigin({ MAP_TILE_URL: 'https://{s}.tile.example/{z}/{x}/{y}.png' })).toBe(
      'https://a.tile.example',
    );
    expect(() => readTodayConfig({ MAP_TILE_URL: 'ne-adresa' })).toThrow();
    const previous = process.env.MAP_TILE_URL;
    process.env.MAP_TILE_URL = 'https://tile.example/{z}/{x}/{y}.png';
    try {
      const { service } = await testService();
      const app = createApp(
        {
          accessCode: code,
          port: 0,
          webDistDir: null,
          records: memoryRecordsConfig({ dataDir: null }),
        },
        { records: service, features: [] },
      );
      const csp = (await app.request('/api/health')).headers.get('content-security-policy') ?? '';
      expect(csp).toContain("connect-src 'self' https://tile.example");
      expect(csp).toContain('img-src');
      expect(csp).not.toContain('script-src https');
    } finally {
      if (previous === undefined) delete process.env.MAP_TILE_URL;
      else process.env.MAP_TILE_URL = previous;
    }
  });
});

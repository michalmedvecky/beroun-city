import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { ACCESS_COOKIE, accessToken } from './access.js';
import { createApp } from './app.js';
import { pruneBackups, snapshotDatabase } from './backup.js';
import { memoryRecordsConfig } from './config.js';
import { WindowCounter } from './security.js';
import { testService } from './records/testing.js';

const accessCode = 'test-code-123';
const cookie = `${ACCESS_COOKIE}=${accessToken(accessCode)}`;
const base = { accessCode, port: 0, webDistDir: null, records: memoryRecordsConfig() };

describe('window counter', () => {
  it('counts per key and starts over after the window', () => {
    let now = 0;
    const counter = new WindowCounter(1000, () => now);
    expect(counter.hit('a')).toBe(1);
    expect(counter.hit('a')).toBe(2);
    expect(counter.hit('b')).toBe(1);
    now = 1500;
    expect(counter.count('a')).toBe(0);
    expect(counter.hit('a')).toBe(1);
  });
});

describe('access code attempts', () => {
  it('blocks an address after too many wrong codes, even for the right one', async () => {
    const app = createApp({
      ...base,
      security: {
        trustProxyHops: 1,
        apiRequestsPerMinute: 0,
        accessFailuresPer10Min: 3,
        presenterCode: null,
        version: null,
      },
    });
    const post = (code: string, ip: string) =>
      app.request('/api/access', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
        body: JSON.stringify({ code }),
      });
    for (let i = 0; i < 3; i++) expect((await post('nope', '10.0.0.1')).status).toBe(401);
    expect((await post(accessCode, '10.0.0.1')).status).toBe(429);
    expect((await post(accessCode, '10.0.0.2')).status).toBe(200);
  });
});

describe('request limits', () => {
  it('answers 429 over the per-minute limit but never for the health check', async () => {
    const app = createApp({
      ...base,
      security: {
        trustProxyHops: 0,
        apiRequestsPerMinute: 3,
        accessFailuresPer10Min: 10,
        presenterCode: null,
        version: null,
      },
    });
    const statuses: number[] = [];
    for (let i = 0; i < 5; i++) statuses.push((await app.request('/api/access')).status);
    expect(statuses).toEqual([200, 200, 200, 429, 429]);
    expect((await app.request('/api/health')).status).toBe(200);
  });

  it('refuses a body over one megabyte on an ordinary route', async () => {
    const app = createApp(base);
    const res = await app.request('/api/access', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: 'x'.repeat(2 * 1024 * 1024) }),
    });
    expect(res.status).toBe(413);
  });

  it('sends the permissions policy and HSTS', async () => {
    const res = await createApp(base).request('/api/health');
    expect(res.headers.get('permissions-policy')).toContain('camera=(self)');
    expect(res.headers.get('strict-transport-security')).toContain('max-age=');
  });
});

describe('ops status', () => {
  it('needs the access code and, when set, the presenter code', async () => {
    const { service: records } = await testService();
    const app = createApp(
      {
        ...base,
        security: {
          trustProxyHops: 0,
          apiRequestsPerMinute: 0,
          accessFailuresPer10Min: 10,
          presenterCode: 'pres-1',
          version: 'abc123',
        },
      },
      { records, features: [] },
    );
    expect((await app.request('/api/ops/status')).status).toBe(401);
    expect((await app.request('/api/ops/status', { headers: { cookie } })).status).toBe(401);
    const res = await app.request('/api/ops/status', {
      headers: { cookie, 'x-presenter-code': 'pres-1' },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toMatchObject({ status: 'ok', version: 'abc123', storage: 'memory' });
    expect(JSON.stringify(body)).not.toContain(accessCode);
    records.close();
  });
});

describe('database backup', () => {
  it('snapshots a database and keeps only the newest files', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'beroun-backup-'));
    const source = new DatabaseSync(':memory:');
    source.exec('CREATE TABLE t (x INTEGER); INSERT INTO t VALUES (42);');
    for (const stamp of ['20260101-000000', '20260102-000000', '20260103-000000']) {
      await snapshotDatabase(source, join(dir, `records-${stamp}.sqlite`));
    }
    expect(pruneBackups(dir, 2)).toEqual(['records-20260101-000000.sqlite']);
    expect(readdirSync(dir)).toHaveLength(2);
    const copy = new DatabaseSync(join(dir, 'records-20260103-000000.sqlite'));
    expect(copy.prepare('SELECT x FROM t').get()).toEqual({ x: 42 });
    copy.close();
  });
});

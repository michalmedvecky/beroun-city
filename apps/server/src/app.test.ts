import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACCESS_COOKIE, accessToken } from './access.js';
import { createApp } from './app.js';
import { memoryRecordsConfig } from './config.js';

const accessCode = 'test-code-123';

function makeDist(): string {
  const dir = mkdtempSync(join(tmpdir(), 'beroun-web-'));
  writeFileSync(join(dir, 'index.html'), '<!doctype html><title>shell</title>');
  mkdirSync(join(dir, 'assets'));
  writeFileSync(join(dir, 'assets', 'app.js'), 'console.log(1)');
  return dir;
}

const app = createApp({
  accessCode,
  port: 0,
  webDistDir: makeDist(),
  records: memoryRecordsConfig(),
});
const cookie = `${ACCESS_COOKIE}=${accessToken(accessCode)}`;

describe('server', () => {
  it('answers the health check without a code', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('forbids indexing by headers and robots.txt', async () => {
    const robots = await app.request('/robots.txt');
    expect(await robots.text()).toContain('Disallow: /');
    for (const path of ['/', '/app', '/api/health', '/robots.txt']) {
      const res = await app.request(path);
      expect(res.headers.get('X-Robots-Tag')).toContain('noindex');
    }
  });

  it('rejects a wrong access code', async () => {
    const res = await app.request('/api/access', {
      method: 'POST',
      body: JSON.stringify({ code: 'wrong' }),
      headers: { 'Content-Type': 'application/json' },
    });
    expect(res.status).toBe(401);
    expect(res.headers.get('Set-Cookie')).toBeNull();
  });

  it('accepts the right code and sets an http-only cookie without the code in it', async () => {
    const res = await app.request('/api/access', {
      method: 'POST',
      body: JSON.stringify({ code: ` ${accessCode} ` }),
      headers: { 'Content-Type': 'application/json' },
    });
    expect(res.status).toBe(200);
    const setCookie = res.headers.get('Set-Cookie') ?? '';
    expect(setCookie).toContain(`${ACCESS_COOKIE}=`);
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).not.toContain(accessCode);
  });

  it('reports access state', async () => {
    const without = await app.request('/api/access');
    expect(await without.json()).toEqual({ granted: false });
    const withCookie = await app.request('/api/access', { headers: { Cookie: cookie } });
    expect(await withCookie.json()).toEqual({ granted: true });
  });

  it('guards every other API route', async () => {
    const without = await app.request('/api/anything');
    expect(without.status).toBe(401);
    const withCookie = await app.request('/api/anything', { headers: { Cookie: cookie } });
    expect(withCookie.status).toBe(404);
  });

  it('serves the client shell for client routes', async () => {
    for (const path of ['/', '/app', '/pruvodce', '/displej', '/app/ukazka']) {
      const res = await app.request(path);
      expect(res.status).toBe(200);
      expect(await res.text()).toContain('shell');
    }
    const asset = await app.request('/assets/app.js');
    expect(asset.headers.get('Cache-Control')).toContain('immutable');
  });
});

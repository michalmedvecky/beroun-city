import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACCESS_COOKIE, accessToken } from '../../access.js';
import { createApp } from '../../app.js';
import { memoryRecordsConfig } from '../../config.js';
import { testService } from '../../records/testing.js';

const code = 'demo-data-test';
const cookie = `${ACCESS_COOKIE}=${accessToken(code)}`;

async function appWith(dataDir: string) {
  const { service } = await testService({ dataDir: null });
  const config = {
    accessCode: code,
    port: 0,
    webDistDir: null,
    records: memoryRecordsConfig({ dataDir }),
  };
  return createApp(config, { records: service });
}

function write(dir: string, path: string, content: unknown) {
  mkdirSync(join(dir, path, '..'), { recursive: true });
  writeFileSync(join(dir, path), JSON.stringify(content));
}

describe('data z balíku 04', () => {
  it('bez souborů řekne česky, co udělat', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'demo-data-'));
    const res = await (
      await appWith(dir)
    ).request('/api/opendata/addresses', { headers: { cookie } });
    expect(res.status).toBe(404);
    expect(((await res.json()) as { message: string }).message).toContain('pnpm import');
    expect(
      (await (await appWith(dir)).request('/api/demo/seed', { headers: { cookie } })).status,
    ).toBe(404);
  });

  it('za přístupovým kódem', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'demo-data-'));
    expect((await (await appWith(dir)).request('/api/opendata/addresses')).status).toBe(401);
  });

  it('adresy hledá bez diakritiky a vrací zdroj', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'demo-data-'));
    write(dir, 'open/addresses.json', {
      fetchedAt: '2026-12-16T00:00:00.000Z',
      source: {
        name: 'ČÚZK, RÚIAN',
        url: 'https://www.cuzk.gov.cz/ruian/RUIAN.aspx',
        fetchedAt: '2026-12-16T00:00:00.000Z',
        license: 'CC BY 4.0',
      },
      items: [
        { label: 'Plzeňská 12, Beroun', street: 'Plzeňská', lat: 49.96, lon: 14.07 },
        { label: 'Husovo náměstí 3, Beroun', street: 'Husovo náměstí', lat: 49.963, lon: 14.072 },
      ],
    });
    const res = await (
      await appWith(dir)
    ).request('/api/opendata/addresses?q=plzen', { headers: { cookie } });
    const body = (await res.json()) as { items: { label: string }[]; source: { license: string } };
    expect(body.items.map((a) => a.label)).toEqual(['Plzeňská 12, Beroun']);
    expect(body.source.license).toBe('CC BY 4.0');
  });

  it('jízdní řády podle zastávky a manifest smyšleného světa', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'demo-data-'));
    write(dir, 'open/transport.json', {
      source: { name: 'PID', url: 'https://pid.cz', fetchedAt: 'x', license: 'CC BY 4.0' },
      items: [
        {
          stops: [
            { id: 'U1', name: 'Beroun' },
            { id: 'U2', name: 'Zdice' },
          ],
          routes: [{ id: 'L1' }, { id: 'L2' }],
          departures: [
            { stopId: 'U1', routeId: 'L1' },
            { stopId: 'U2', routeId: 'L2' },
          ],
          services: [{ id: 'S' }],
        },
      ],
    });
    write(dir, 'seed/manifest.json', { version: 1, identities: [] });
    const app = await appWith(dir);
    const transport = (await (
      await app.request('/api/opendata/transport?stop=beroun', { headers: { cookie } })
    ).json()) as { stops: unknown[]; routes: { id: string }[] };
    expect(transport.stops).toHaveLength(1);
    expect(transport.routes.map((r) => r.id)).toEqual(['L1']);
    expect(
      (
        (await (await app.request('/api/demo/seed', { headers: { cookie } })).json()) as {
          version: number;
        }
      ).version,
    ).toBe(1);
  });
});

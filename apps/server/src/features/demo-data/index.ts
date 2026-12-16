/**
 * Read access to what package 04 puts into `data/`:
 *
 * - `GET /api/demo/seed`: manifest of the fictional world (who is made up, personas, institutions).
 * - `GET /api/opendata/addresses?q=&limit=`: addresses of the town (RÚIAN), for "Moje ulice".
 * - `GET /api/opendata/transport?stop=`: timetables of lines through the Beroun district (PID).
 * - `GET /api/opendata/live-departures`: a snapshot of live departures (Golemio), when imported.
 *
 * Records of imported content, places, contracts and events are read from the
 * normal records API (`/api/records?type=city.beroun.content.imported`, …).
 * The files are written by `pnpm import` and `pnpm seed`; they are never in git.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Hono } from 'hono';
import type { ServerContext, ServerFeature } from '../registry.js';

interface FileContent {
  fetchedAt?: string;
  source?: { name: string; url: string; fetchedAt: string; license?: string };
  items?: unknown[];
}

function readJson<T>(file: string): T | null {
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, 'utf8')) as T;
}

/** Search without diacritics and case. */
function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

const MISSING = (what: string) => ({
  error: 'not_imported',
  message: `${what} ještě není načtené. Spusť „pnpm import“ (nebo „pnpm seed“) na počítači s přístupem ke zdrojům.`,
});

export function demoSeedRoutes(ctx: ServerContext): Hono {
  const app = new Hono();
  app.get('/seed', (c) => {
    const dir = ctx.config.records.dataDir;
    const manifest = dir ? readJson<unknown>(join(dir, 'seed', 'manifest.json')) : null;
    return manifest ? c.json(manifest) : c.json(MISSING('Smyšlený svět'), 404);
  });
  return app;
}

interface Address {
  label: string;
  street: string;
  lat: number;
  lon: number;
}

interface Transport {
  stops: { id: string; name: string }[];
  routes: { id: string }[];
  departures: { stopId: string; routeId: string }[];
  services: { id: string }[];
}

export function openDataRoutes(ctx: ServerContext): Hono {
  const app = new Hono();
  const file = (name: string) =>
    ctx.config.records.dataDir ? join(ctx.config.records.dataDir, 'open', `${name}.json`) : '';

  app.get('/addresses', (c) => {
    const content = readJson<FileContent>(file('addresses'));
    if (!content) return c.json(MISSING('Seznam adres'), 404);
    const query = fold(c.req.query('q') ?? '');
    const limit = Math.min(Math.max(Number(c.req.query('limit') ?? 20) || 20, 1), 200);
    const items = ((content.items ?? []) as Address[])
      .filter((a) => !query || fold(a.label).includes(query))
      .slice(0, limit);
    return c.json({ source: content.source, fetchedAt: content.fetchedAt, items });
  });

  app.get('/transport', (c) => {
    const content = readJson<FileContent>(file('transport'));
    if (!content) return c.json(MISSING('Jízdní řády'), 404);
    const transport = (content.items?.[0] ?? {
      stops: [],
      routes: [],
      departures: [],
      services: [],
    }) as Transport;
    const stop = fold(c.req.query('stop') ?? '');
    if (stop) {
      const stops = transport.stops.filter((s) => fold(s.name).startsWith(stop));
      const ids = new Set(stops.map((s) => s.id));
      const departures = transport.departures.filter((d) => ids.has(d.stopId));
      const routeIds = new Set(departures.map((d) => d.routeId));
      return c.json({
        source: content.source,
        fetchedAt: content.fetchedAt,
        stops,
        departures,
        routes: transport.routes.filter((r) => routeIds.has(r.id)),
        services: transport.services,
      });
    }
    return c.json({ source: content.source, fetchedAt: content.fetchedAt, ...transport });
  });

  app.get('/live-departures', (c) => {
    const content = readJson<FileContent>(file('live-departures'));
    if (!content) return c.json(MISSING('Živé odjezdy'), 404);
    return c.json({
      source: content.source,
      fetchedAt: content.fetchedAt,
      items: content.items ?? [],
    });
  });
  return app;
}

export const DEMO_DATA_FEATURES: readonly ServerFeature[] = [
  { id: 'demo-seed', path: 'demo', routes: demoSeedRoutes },
  { id: 'open-data', path: 'opendata', routes: openDataRoutes },
];

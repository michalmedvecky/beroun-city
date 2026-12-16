/**
 * Read-only MCP server for other assistants, mounted at /api/mcp (Streamable
 * HTTP, official SDK `@modelcontextprotocol/server`). Same public data as
 * Medvěd: city content, events, places, departures, public questions. It
 * cannot write anything. Protected by the demo access code: the client sends
 * `Authorization: Bearer <access code>` (see access.ts) or the access cookie.
 * How to connect it: docs in apps/server/src/features/assistant/MCP.md.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { RecordTypes, type BodyOf } from '@beroun/records';
import { Hono } from 'hono';
import * as z from 'zod';
import type { RecordService } from '../../records/index.js';
import type { ServerContext } from '../registry.js';
import { fold } from './czech.js';
import { sourceIndex } from './index.js';
import { collectRecordSources } from './sources.js';

const NOTE =
  'Neoficiální demo platformy pro Beroun. Údaje jsou veřejné, u každého je zdroj a odkaz; převzatý obsah a smyšlená data jsou tak označené.';

function json(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] };
}

function readOpen<T>(dataDir: string | null, name: string): T | null {
  if (!dataDir) return null;
  const file = join(dataDir, 'open', `${name}.json`);
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T;
  } catch {
    return null;
  }
}

const instanceArg = z
  .enum(['beroun', 'kralovy-dvur'])
  .optional()
  .describe('Instance: beroun (výchozí) nebo kralovy-dvur');

export function buildMcpServer(records: RecordService, dataDir: string | null): McpServer {
  const server = new McpServer({ name: 'beroun-city-demo', version: '0.1.0' });
  const readOnly = { readOnlyHint: true, openWorldHint: false };

  server.registerTool(
    'search_city_content',
    {
      title: 'Hledat v obsahu města',
      description:
        'Full-text search (Czech) over public city content: imported pages and news of the town website, public questions with town hall answers, events, places, timetables. Hledání v obsahu města.',
      inputSchema: z.object({
        query: z.string().min(2).max(300).describe('Co hledat, česky'),
        instance: instanceArg,
        limit: z.number().int().min(1).max(10).optional(),
      }),
      annotations: readOnly,
    },
    async ({ query, instance, limit }) => {
      const hits = sourceIndex(records, dataDir, instance ?? 'beroun').search(query, {
        limit: limit ?? 5,
        minCoverage: 0.34,
      });
      return json({
        note: NOTE,
        results: hits.map((h) => ({
          title: h.doc.title,
          kind: h.doc.kind,
          source: h.doc.sourceName,
          url: h.doc.url,
          excerpt: h.excerpt,
        })),
      });
    },
  );

  server.registerTool(
    'list_events',
    {
      title: 'Akce v kalendáři',
      description: 'Upcoming public events from the calendar, with source. Akce v kalendáři.',
      inputSchema: z.object({
        from: z.string().optional().describe('Od kdy (ISO datum), výchozí teď'),
        days: z.number().int().min(1).max(60).optional().describe('Kolik dní dopředu, výchozí 14'),
        text: z.string().max(100).optional().describe('Hledat v názvu'),
        instance: instanceArg,
      }),
      annotations: readOnly,
    },
    async ({ from, days, text, instance }) => {
      const start = from ? Date.parse(from) : records.now();
      const end = start + (days ?? 14) * 86_400_000;
      const needle = text ? fold(text) : '';
      const events = collectEventItems(records, instance ?? 'beroun')
        .filter((e) => {
          const t = Date.parse(e.startsAt);
          return (
            t >= start - 6 * 3600_000 && t <= end && (!needle || fold(e.title).includes(needle))
          );
        })
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
        .slice(0, 50);
      return json({ note: NOTE, events });
    },
  );

  server.registerTool(
    'find_places',
    {
      title: 'Místa',
      description:
        'Places (sights, playgrounds, trails, chargers) with municipality and source. Místa na mapě.',
      inputSchema: z.object({
        text: z.string().max(100).optional().describe('Hledat v názvu a popisu'),
        municipality: z.string().max(100).optional().describe('Obec'),
        instance: instanceArg,
      }),
      annotations: readOnly,
    },
    async ({ text, municipality, instance }) => {
      const needle = text ? fold(text) : '';
      const town = municipality ? fold(municipality) : '';
      const places = collectRecordSources(records, instance ?? 'beroun')
        .filter((d) => d.kind === 'place')
        .filter((d) => !needle || fold(`${d.title} ${d.text}`).includes(needle))
        .filter((d) => !town || fold(d.text).includes(town))
        .slice(0, 50)
        .map((d) => ({ name: d.title, description: d.text, url: d.url, source: d.sourceName }));
      return json({ note: NOTE, places });
    },
  );

  server.registerTool(
    'departures',
    {
      title: 'Odjezdy',
      description:
        'Departures from a stop near Beroun: a live snapshot when imported (Golemio), otherwise the timetable (PID GTFS, CC BY 4.0). Odjezdy ze zastávky.',
      inputSchema: z.object({
        stop: z.string().min(2).max(100).describe('Začátek názvu zastávky, např. Beroun'),
      }),
      annotations: readOnly,
    },
    async ({ stop }) => {
      const needle = fold(stop);
      const live = readOpen<{ source?: unknown; fetchedAt?: string; items?: { stop: string }[] }>(
        dataDir,
        'live-departures',
      );
      const liveItems = (live?.items ?? [])
        .filter((d) => fold(d.stop).startsWith(needle))
        .slice(0, 30);
      if (liveItems.length) {
        return json({
          note: NOTE,
          kind: 'live-snapshot',
          source: live?.source,
          fetchedAt: live?.fetchedAt,
          departures: liveItems,
        });
      }
      const timetable = readOpen<{
        source?: unknown;
        fetchedAt?: string;
        items?: {
          stops: { id: string; name: string }[];
          routes: { id: string; shortName: string }[];
          departures: { stopId: string; routeId: string; headsign: string; time: string }[];
        }[];
      }>(dataDir, 'transport');
      const t = timetable?.items?.[0];
      if (!t) {
        return json({
          note: NOTE,
          kind: 'none',
          message: 'Jízdní řády nejsou v tomhle demu načtené (pnpm import:data transport).',
        });
      }
      const stops = new Map(
        t.stops.filter((s) => fold(s.name).startsWith(needle)).map((s) => [s.id, s.name]),
      );
      const routes = new Map(t.routes.map((r) => [r.id, r.shortName]));
      const departures = t.departures
        .filter((d) => stops.has(d.stopId))
        .sort((a, b) => a.time.localeCompare(b.time))
        .slice(0, 60)
        .map((d) => ({
          stop: stops.get(d.stopId),
          line: routes.get(d.routeId),
          headsign: d.headsign,
          time: d.time,
        }));
      return json({
        note: NOTE,
        kind: 'timetable',
        source: timetable?.source,
        fetchedAt: timetable?.fetchedAt,
        departures,
      });
    },
  );

  server.registerTool(
    'public_questions',
    {
      title: 'Veřejné dotazy na radnici',
      description:
        'Public questions to the town hall and their public answers. Veřejné dotazy a odpovědi.',
      inputSchema: z.object({ text: z.string().max(100).optional(), instance: instanceArg }),
      annotations: readOnly,
    },
    async ({ text, instance }) => {
      const needle = text ? fold(text) : '';
      const id = instance ?? 'beroun';
      const answers = new Map<string, string[]>();
      for (const a of records.query(
        { types: [RecordTypes.answer.type], instances: [id], limit: 200 },
        null,
      ).items) {
        const body = a.record.body as BodyOf<'answer'>;
        answers.set(body.subject, [...(answers.get(body.subject) ?? []), body.text]);
      }
      const questions = records
        .query({ types: [RecordTypes.question.type], instances: [id], limit: 200 }, null)
        .items.map((q) => {
          const body = q.record.body as BodyOf<'question'>;
          return {
            title: body.title,
            text: body.text,
            askedAt: q.record.createdAt,
            answers: answers.get(q.hash) ?? [],
            link: `/app/urad/dotaz/${q.hash}`,
          };
        })
        .filter((q) => !needle || fold(`${q.title} ${q.text}`).includes(needle))
        .slice(0, 50);
      return json({ note: NOTE, questions });
    },
  );

  return server;
}

function collectEventItems(records: RecordService, instance: string) {
  return records
    .query({ types: [RecordTypes.event.type], instances: [instance], limit: 200 }, null)
    .items.filter((e) => e.record.visibility === 'public')
    .map((e) => {
      const body = e.record.body as BodyOf<'event'>;
      return {
        title: body.title,
        startsAt: body.startsAt,
        endsAt: body.endsAt ?? null,
        place: body.place?.name ?? null,
        source: body.source
          ? { name: body.source.name, url: body.source.url }
          : { name: 'Kalendář dema', url: '/app/kalendar' },
      };
    });
}

export function mcpRoutes(ctx: ServerContext): Hono {
  const handler = createMcpHandler(() => buildMcpServer(ctx.records, ctx.config.records.dataDir), {
    onerror: (error) => console.warn('MCP:', error.message),
  });
  const api = new Hono();
  api.all('/', (c) => handler.fetch(c.req.raw));
  return api;
}

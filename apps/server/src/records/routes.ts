/**
 * HTTP API of records, files, live changes and checkpoints. Mounted under /api
 * behind the access code. Described for other packages in packages/records/README.md.
 */
import {
  MAX_RECORD_BYTES,
  RecordError,
  allLexicons,
  isDatetime,
  isHash,
  type RecordItem,
} from '@beroun/records';
import { Hono, type Context } from 'hono';
import { streamSSE } from 'hono/streaming';
import type { ParsedQuery, RecordService, Viewer } from './service.js';

const UPLOADS_PER_HOUR = 200;
const KEEPALIVE_MS = 25_000;

function errorBody(error: RecordError) {
  return {
    error: error.code,
    message: error.message,
    ...(error.issues.length ? { issues: error.issues } : {}),
  };
}

function bad(message: string, path?: string): RecordError {
  return new RecordError('malformed', message, path ? [{ path, message }] : []);
}

function listParam(value: string | undefined): string[] | undefined {
  if (!value) return undefined;
  const items = value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  return items.length ? items.slice(0, 50) : undefined;
}

function timeParam(value: string | undefined, name: string): number | undefined {
  if (value === undefined || value === '') return undefined;
  if (!isDatetime(value)) throw bad(`${name}: čekám čas ve tvaru ISO 8601`, name);
  return Date.parse(value);
}

function intParam(value: string | undefined, name: string): number | undefined {
  if (value === undefined || value === '') return undefined;
  if (!/^\d{1,15}$/.test(value)) throw bad(`${name}: čekám celé číslo`, name);
  return Number(value);
}

export function parseQuery(params: Record<string, string | undefined>): ParsedQuery {
  const query: ParsedQuery = {
    types: listParam(params.type),
    instances: listParam(params.instance),
    author: params.author || undefined,
    actingFor: params.actingFor || undefined,
    subject: params.subject || undefined,
    since: timeParam(params.since, 'since'),
    until: timeParam(params.until, 'until'),
    limit: intParam(params.limit, 'limit'),
    cursor: intParam(params.cursor, 'cursor'),
  };
  if (params.order) {
    if (params.order !== 'newest' && params.order !== 'oldest')
      throw bad('order: newest nebo oldest', 'order');
    query.order = params.order;
  }
  if (params.bbox) {
    const parts = params.bbox.split(',').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
      throw bad('bbox: čekám čtyři čísla minLon,minLat,maxLon,maxLat ve stupních', 'bbox');
    }
    query.bbox = parts as [number, number, number, number];
  }
  return query;
}

/** Reads `Authorization: Signed <code>` (or `?auth=` for EventSource). Null when absent. */
async function viewerOf(c: Context, service: RecordService): Promise<Viewer | null> {
  const header = c.req.header('authorization');
  const code = header?.startsWith('Signed ') ? header.slice('Signed '.length) : c.req.query('auth');
  if (!code) return null;
  return service.viewerFromCode(code);
}

function parseRange(
  header: string | undefined,
  size: number,
): { start: number; end: number } | null | 'invalid' {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (match[1] === '' && match[2] === '')) return 'invalid';
  let start: number;
  let end: number;
  if (match[1] === '') {
    const suffix = Number(match[2]);
    start = Math.max(size - suffix, 0);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1);
  }
  if (start > end || start >= size) return 'invalid';
  return { start, end };
}

export function recordRoutes(service: RecordService): Hono {
  const api = new Hono();

  api.onError((error, c) => {
    if (error instanceof RecordError) {
      return c.json(errorBody(error), error.status as 400);
    }
    console.error(error);
    return c.json({ error: 'server_error', message: 'Na serveru se něco pokazilo.' }, 500);
  });

  api.post('/records', async (c) => {
    const length = Number(c.req.header('content-length') ?? 0);
    if (length > MAX_RECORD_BYTES * 2) {
      throw new RecordError('too_large', 'Záznam je moc velký.', [], 413);
    }
    const text = await c.req.text();
    if (text.length > MAX_RECORD_BYTES * 2)
      throw new RecordError('too_large', 'Záznam je moc velký.', [], 413);
    let input: unknown;
    try {
      input = JSON.parse(text);
    } catch {
      throw new RecordError('malformed', 'Tělo požadavku není platný JSON.');
    }
    const { item, duplicate } = await service.ingest(input);
    return c.json(item, duplicate ? 200 : 201);
  });

  api.get('/records', async (c) => {
    const viewer = await viewerOf(c, service);
    return c.json(service.query(parseQuery(c.req.query()), viewer));
  });

  api.get('/records/stream', async (c) => {
    const viewer = await viewerOf(c, service);
    const types = listParam(c.req.query('type'));
    const instances = listParam(c.req.query('instance'));
    const lastId = Number(c.req.header('last-event-id') ?? c.req.query('lastEventId') ?? NaN);
    const matches = (item: RecordItem) =>
      (!types || types.includes(item.record.$type)) &&
      (!instances || instances.includes(item.instance));

    return streamSSE(c, async (stream) => {
      const queue: { item: RecordItem; seq: number }[] = [];
      let wake: (() => void) | null = null;
      let closed = false;
      const unsubscribe = service.onRecord((item, audience, seq) => {
        if (!matches(item) || !service.canSee(audience, viewer)) return;
        if (!service.filterReadable([item]).length) return;
        queue.push({ item, seq });
        wake?.();
      });
      stream.onAbort(() => {
        closed = true;
        wake?.();
      });
      try {
        await stream.writeSSE({
          event: 'ready',
          data: JSON.stringify({ viewer: viewer?.identity ?? null }),
          retry: 2000,
        });
        if (Number.isInteger(lastId) && lastId >= 0) {
          for (const entry of service.replayAfter(lastId, { types, instances }, viewer))
            queue.unshift(entry);
          queue.sort((a, b) => a.seq - b.seq);
        }
        let lastSent = Number.isInteger(lastId) ? lastId : 0;
        while (!closed) {
          if (!queue.length) {
            const timedOut = await new Promise<boolean>((resolve) => {
              const timer = setTimeout(() => resolve(true), KEEPALIVE_MS);
              wake = () => {
                clearTimeout(timer);
                resolve(false);
              };
            });
            wake = null;
            if (timedOut && !closed) await stream.write(': keepalive\n\n');
            continue;
          }
          const next = queue.shift() as { item: RecordItem; seq: number };
          if (next.seq <= lastSent) continue;
          lastSent = next.seq;
          await stream.writeSSE({
            event: 'record',
            id: String(next.seq),
            data: JSON.stringify(next.item),
          });
        }
      } finally {
        unsubscribe();
      }
    });
  });

  api.get('/records/:hash', async (c) => {
    const hash = c.req.param('hash');
    if (!isHash(hash)) throw bad('Tohle není otisk záznamu.', 'hash');
    const result = service.get(hash, await viewerOf(c, service));
    if (!result) return c.json({ error: 'not_found', message: 'Záznam tu není.' }, 404);
    if (result.status !== 'active') return c.json(result, 410);
    return c.json(result);
  });

  api.post('/files', async (c) => {
    const viewer = await viewerOf(c, service);
    if (!viewer) {
      throw new RecordError(
        'forbidden',
        'Nahrávat může jen identita s klíčem v zařízení.',
        [],
        401,
      );
    }
    const max = Math.max(service.config.maxImageBytes, service.config.maxVideoBytes);
    if (Number(c.req.header('content-length') ?? 0) > max) {
      throw new RecordError('too_large', 'Soubor je moc velký.', [], 413);
    }
    if (service.uploadsSince(viewer.identity, service.now() - 3_600_000) >= UPLOADS_PER_HOUR) {
      throw new RecordError('rate_limited', 'Moc souborů za hodinu. Zkus to později.', [], 429);
    }
    const mime = (c.req.header('content-type') ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
    const bytes = new Uint8Array(await c.req.arrayBuffer());
    const info = await service.putFile(bytes, mime, viewer.identity);
    return c.json(info, 201);
  });

  api.get('/files/:hash', async (c) => {
    const hash = c.req.param('hash');
    const info = isHash(hash) ? service.fileInfo(hash) : null;
    if (!info) return c.json({ error: 'not_found', message: 'Soubor tu není.' }, 404);
    const range = parseRange(c.req.header('range'), info.size);
    const headers: Record<string, string> = {
      'Content-Type': info.mimeType,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=31536000, immutable',
      ETag: `"${info.hash}"`,
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline',
    };
    if (range === 'invalid') {
      return new Response(null, {
        status: 416,
        headers: { ...headers, 'Content-Range': `bytes */${info.size}` },
      });
    }
    if (c.req.header('if-none-match') === headers.ETag)
      return new Response(null, { status: 304, headers });
    const stream = await service.blobs.get(hash, range ?? undefined);
    if (!stream) return c.json({ error: 'not_found', message: 'Soubor v úložišti chybí.' }, 404);
    if (range) {
      return new Response(stream, {
        status: 206,
        headers: {
          ...headers,
          'Content-Range': `bytes ${range.start}-${range.end}/${info.size}`,
          'Content-Length': String(range.end - range.start + 1),
        },
      });
    }
    return new Response(stream, {
      status: 200,
      headers: { ...headers, 'Content-Length': String(info.size) },
    });
  });

  api.get('/instances', (c) =>
    c.json({ instances: service.instances(), agents: service.agents() }),
  );

  api.get('/identities/:id', (c) => {
    const info = service.identityInfo(c.req.param('id'));
    if (!info) return c.json({ error: 'not_found', message: 'Tuhle identitu server nezná.' }, 404);
    return c.json(info);
  });

  api.get('/checkpoints', (c) => {
    const requested =
      listParam(c.req.query('instance')) ?? service.config.instances.map((i) => i.id);
    return c.json({ checkpoints: requested.flatMap((instance) => service.checkpoints(instance)) });
  });

  api.get('/checkpoints/:instance/:seq', (c) => {
    const seq = intParam(c.req.param('seq'), 'seq') ?? 0;
    const item = service.checkpoint(c.req.param('instance'), seq);
    if (!item) return c.json({ error: 'not_found', message: 'Takový seznam není.' }, 404);
    return c.json(item);
  });

  api.get('/lexicons', (c) => c.json({ lexicons: allLexicons() }));

  return api;
}

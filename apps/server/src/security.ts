/**
 * Operations basics (package 15): per-client request limits, a small error log
 * for the presenter and the status endpoint. Everything lives in memory of the
 * one server process; the demo is one room, not a public service.
 */
import { statSync } from 'node:fs';
import { getConnInfo } from '@hono/node-server/conninfo';
import type { Context, MiddlewareHandler } from 'hono';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { RecordService } from './records/index.js';

export interface SecurityConfig {
  /**
   * How many reverse proxies stand in front of the server (0 = none). The client
   * address is then taken from X-Forwarded-For, counted from the right.
   */
  trustProxyHops: number;
  /** Requests per minute from one address to /api. A whole room can sit behind one address. */
  apiRequestsPerMinute: number;
  /** Wrong access codes from one address in ten minutes before it is blocked. */
  accessFailuresPer10Min: number;
  /** When set, /api/ops/status also needs this code in the header X-Presenter-Code. */
  presenterCode: string | null;
  /** Free-text version of the running build (commit), shown by the status endpoint. */
  version: string | null;
}

export const DEFAULT_SECURITY: SecurityConfig = {
  trustProxyHops: 0,
  apiRequestsPerMinute: 6000,
  accessFailuresPer10Min: 10,
  presenterCode: null,
  version: null,
};

function wholeNumber(raw: string | undefined, fallback: number, name: string): number {
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) throw new Error(`Neplatná hodnota ${name}: ${raw}`);
  return value;
}

export function readSecurityConfig(env: NodeJS.ProcessEnv = process.env): SecurityConfig {
  return {
    trustProxyHops: wholeNumber(env.TRUST_PROXY_HOPS, 0, 'TRUST_PROXY_HOPS'),
    apiRequestsPerMinute: wholeNumber(
      env.API_REQUESTS_PER_MINUTE,
      DEFAULT_SECURITY.apiRequestsPerMinute,
      'API_REQUESTS_PER_MINUTE',
    ),
    accessFailuresPer10Min: wholeNumber(
      env.ACCESS_FAILURES_PER_10_MIN,
      DEFAULT_SECURITY.accessFailuresPer10Min,
      'ACCESS_FAILURES_PER_10_MIN',
    ),
    presenterCode: env.PRESENTER_CODE?.trim() || null,
    version: env.APP_VERSION?.trim() || null,
  };
}

/** Address of the client. Behind a proxy from X-Forwarded-For, otherwise from the socket. */
export function clientAddress(c: Context, hops: number): string {
  if (hops > 0) {
    const parts = (c.req.header('x-forwarded-for') ?? '')
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    const picked = parts[parts.length - hops] ?? parts[0];
    if (picked) return picked;
  }
  try {
    return getConnInfo(c).remote.address ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

/** Counts events per key in a sliding bucket of fixed windows. */
export class WindowCounter {
  private readonly hits = new Map<string, { start: number; count: number }>();

  constructor(
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Adds one hit and returns the count in the current window. */
  hit(key: string): number {
    const now = this.now();
    this.sweep(now);
    const entry = this.hits.get(key);
    if (!entry || now - entry.start >= this.windowMs) {
      this.hits.set(key, { start: now, count: 1 });
      return 1;
    }
    entry.count += 1;
    return entry.count;
  }

  count(key: string): number {
    const entry = this.hits.get(key);
    return entry && this.now() - entry.start < this.windowMs ? entry.count : 0;
  }

  private lastSweep = 0;
  private sweep(now: number): void {
    if (now - this.lastSweep < this.windowMs) return;
    this.lastSweep = now;
    for (const [key, entry] of this.hits) {
      if (now - entry.start >= this.windowMs) this.hits.delete(key);
    }
  }
}

export interface LoggedError {
  at: string;
  method: string;
  path: string;
  status: number;
}

/** What the presenter sees: counters and the last server errors. No bodies, no addresses. */
export class OpsStats {
  readonly startedAt = Date.now();
  requests = 0;
  rateLimited = 0;
  accessRefused = 0;
  serverErrors = 0;
  readonly errors: LoggedError[] = [];

  noteResponse(method: string, path: string, status: number): void {
    this.requests += 1;
    if (status === 429) this.rateLimited += 1;
    if (status >= 500) {
      this.serverErrors += 1;
      this.errors.push({ at: new Date().toISOString(), method, path, status });
      if (this.errors.length > 30) this.errors.shift();
    }
  }
}

/** Limits per address on the whole API, and a small body limit on the access code. */
export function apiProtection(
  config: SecurityConfig,
  stats: OpsStats,
  maxUploadBytes: number,
): MiddlewareHandler {
  const perMinute = new WindowCounter(60_000);
  const tooLarge = (c: Context) =>
    c.json({ error: 'too_large', message: 'Tohle je moc velké.' }, 413);
  const uploadLimit = bodyLimit({ maxSize: maxUploadBytes + 1024, onError: tooLarge });
  const smallLimit = bodyLimit({ maxSize: 1024 * 1024, onError: tooLarge });
  return async (c, next) => {
    const path = new URL(c.req.url).pathname;
    if (path !== '/api/health' && config.apiRequestsPerMinute > 0) {
      const address = clientAddress(c, config.trustProxyHops);
      if (perMinute.hit(address) > config.apiRequestsPerMinute) {
        stats.noteResponse(c.req.method, path, 429);
        c.header('Retry-After', '30');
        return c.json({ error: 'rate_limited', message: 'Moc rychle. Zkus to za chvíli.' }, 429);
      }
    }
    // Request bodies are capped by what the route may take: photos and videos get the
    // upload size, everything else (records, messages, access code) one megabyte.
    const limit = path === '/api/files' ? uploadLimit : smallLimit;
    const refused = await limit(c, next);
    if (refused instanceof Response) {
      stats.noteResponse(c.req.method, path, refused.status);
      return refused;
    }
    stats.noteResponse(c.req.method, path, c.res.status);
    return undefined;
  };
}

/** Blocks an address for a while after too many wrong access codes. */
export function accessAttempts(config: SecurityConfig) {
  const failures = new WindowCounter(10 * 60_000);
  return {
    blocked(c: Context): boolean {
      return (
        config.accessFailuresPer10Min > 0 &&
        failures.count(clientAddress(c, config.trustProxyHops)) >= config.accessFailuresPer10Min
      );
    },
    fail(c: Context): void {
      failures.hit(clientAddress(c, config.trustProxyHops));
    },
  };
}

interface SpendRow {
  usd: number;
  calls: number;
}

function safeFileSize(file: string): number | null {
  try {
    return statSync(file).size;
  } catch {
    return null;
  }
}

/** GET /api/ops/status for the presenter. Needs the access code, and the presenter code if one is set. */
export function opsRoutes(
  config: SecurityConfig,
  stats: OpsStats,
  records: RecordService,
  extra: () => Record<string, unknown> = () => ({}),
): Hono {
  const app = new Hono();
  app.get('/status', (c) => {
    if (config.presenterCode && c.req.header('x-presenter-code') !== config.presenterCode) {
      return c.json({ error: 'presenter_required', message: 'Chybí kód přednášejícího.' }, 401);
    }
    const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Prague' });
    let spend: SpendRow | null;
    try {
      spend = records.db.get<SpendRow>('SELECT usd, calls FROM ai_spend WHERE day = :day', {
        day,
      }) ?? { usd: 0, calls: 0 };
    } catch {
      spend = null; // the assistant has not created its table yet
    }
    const total = records.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM records');
    const file = records.config.databaseFile;
    return c.json({
      status: 'ok',
      version: config.version,
      node: process.version,
      uptimeSeconds: Math.round((Date.now() - stats.startedAt) / 1000),
      storage: records.config.storage.kind,
      records: total?.n ?? null,
      databaseBytes: file === ':memory:' ? null : safeFileSize(file),
      ai: spend ? { day, spentUsd: spend.usd, calls: spend.calls } : null,
      requests: stats.requests,
      rateLimited: stats.rateLimited,
      serverErrors: stats.serverErrors,
      lastErrors: stats.errors.slice(-10).reverse(),
      ...extra(),
    });
  });
  return app;
}

import type { Hono } from 'hono';
import type { ServerConfig } from '../config.js';
import type { RecordService } from '../records/index.js';
import { DEMO_DATA_FEATURES } from './demo-data/index.js';
import { identityRoutes } from './identity/index.js';
import { badgesRoutes } from './badges/index.js';
import { calendarRoutes } from './calendar/index.js';
import { clubsRoutes } from './clubs/index.js';

/** What a server feature gets: the record service and the configuration. */
export interface ServerContext {
  config: ServerConfig;
  records: RecordService;
}

/**
 * A server feature of a work package. Its routes are mounted at `/api/<path>`
 * behind the access code. Register checks of record types with
 * `ctx.records.addIngestHook(type, hook)` inside `routes`.
 */
export interface ServerFeature {
  /** Stable id, English, e.g. `posts`. Code lives in `features/<id>/`. */
  id: string;
  /** Path under /api, e.g. `posts` gives /api/posts/... Must not be `records` or `files`. */
  path: string;
  routes: (ctx: ServerContext) => Hono;
}

/**
 * The server feature registry: one entry per feature package.
 * Example: `{ id: 'votes', path: 'votes', routes: votesRoutes }`.
 */
export const SERVER_FEATURES: readonly ServerFeature[] = [
  { id: 'identity', path: 'identity', routes: (ctx) => identityRoutes(ctx) },
  ...DEMO_DATA_FEATURES,
  { id: 'clubs', path: 'clubs', routes: (ctx) => clubsRoutes(ctx) },
  { id: 'calendar', path: 'calendar', routes: (ctx) => calendarRoutes(ctx) },
  { id: 'badges', path: 'badges', routes: (ctx) => badgesRoutes(ctx) },
];

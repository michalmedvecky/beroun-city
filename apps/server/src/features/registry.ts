import type { Hono } from 'hono';
import type { ServerConfig } from '../config.js';
import type { RecordService } from '../records/index.js';
import { DEMO_DATA_FEATURES } from './demo-data/index.js';
import { identityRoutes } from './identity/index.js';
import { badgesRoutes } from './badges/index.js';
import { calendarRoutes } from './calendar/index.js';
import { clubsRoutes } from './clubs/index.js';
import { todayRoutes } from './today/index.js';
import { votingFeatureRoutes } from './voting/index.js';
import { feedRoutes } from './feed/index.js';
import { marketRoutes } from './market/index.js';
import { messagesRoutes } from './messages/index.js';
import { officeRoutes } from './office/index.js';
import { assistantRoutes } from './assistant/index.js';
import { mcpRoutes } from './assistant/mcp.js';
import { moderatorRoutes } from './moderator/index.js';
import { presentationRoutes } from './presentation/index.js';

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
  { id: 'voting', path: 'voting', routes: (ctx) => votingFeatureRoutes(ctx) },
  { id: 'messages', path: 'messages', routes: (ctx) => messagesRoutes(ctx) },
  { id: 'office', path: 'office', routes: (ctx) => officeRoutes(ctx) },
  ...DEMO_DATA_FEATURES,
  { id: 'clubs', path: 'clubs', routes: (ctx) => clubsRoutes(ctx) },
  { id: 'calendar', path: 'calendar', routes: (ctx) => calendarRoutes(ctx) },
  { id: 'badges', path: 'badges', routes: (ctx) => badgesRoutes(ctx) },
  { id: 'today', path: 'today', routes: (ctx) => todayRoutes(ctx) },
  { id: 'feed', path: 'feed', routes: (ctx) => feedRoutes(ctx) },
  { id: 'market', path: 'market', routes: (ctx) => marketRoutes(ctx) },
  { id: 'assistant', path: 'assistant', routes: (ctx) => assistantRoutes(ctx) },
  { id: 'moderator', path: 'moderator', routes: (ctx) => moderatorRoutes(ctx) },
  { id: 'mcp', path: 'mcp', routes: (ctx) => mcpRoutes(ctx) },
  { id: 'presentation', path: 'presentation', routes: (ctx) => presentationRoutes(ctx) },
];

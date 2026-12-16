/**
 * Server part of package 06 (Sousedé): rules of the market as ingest hooks and
 * the public counts of exchanges. Mounted at /api/market. Described in README.md.
 */
import { Hono } from 'hono';
import type { ServerContext } from '../registry.js';
import { installHooks } from './hooks.js';
import { marketStats } from './state.js';

export { installHooks } from './hooks.js';
export { marketStats, unpaidUsage, latestUsages } from './state.js';

const MAX_IDS = 100;

export function marketRoutes(ctx: ServerContext): Hono {
  installHooks(ctx);
  const api = new Hono();

  /**
   * Public counts of exchanges and thanks per identity: `?ids=did:demo:a,did:demo:b`.
   * Only counts leave the server, never who exchanged what with whom.
   */
  api.get('/stats', (c) => {
    const ids = (c.req.query('ids') ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter((id) => id.startsWith('did:demo:'))
      .slice(0, MAX_IDS);
    return c.json({ stats: ids.length ? marketStats(ctx.records, ids) : [] });
  });

  return api;
}

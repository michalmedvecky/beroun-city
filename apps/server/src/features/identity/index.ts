/**
 * Server part of package 03 (identita): verification of the demo, personas,
 * recovery, institutions, friends and expiry of anonymous identities.
 * Mounted at /api/identity. Described in README.md.
 */
import type { Hono } from 'hono';
import type { ServerContext } from '../registry.js';
import { readIdentityConfig, type IdentityConfig } from './config.js';
import { directoryRoutes } from './directory.js';
import { installHooks } from './hooks.js';
import { ensureFederation } from './issue.js';
import { expireAnonymousIdentities, IDENTITY_SEEN_SCHEMA } from './lifecycle.js';
import { newApi } from './http.js';
import { recoveryRoutes } from './recovery.js';
import { verifyRoutes } from './verify.js';

export {
  effectiveFriends,
  friendsOf,
  guardianOf,
  guardianSettingsOf,
  isOfficial,
} from './state.js';
export { ensureFederation } from './issue.js';
export { expireAnonymousIdentities } from './lifecycle.js';
export { readIdentityConfig, type IdentityConfig } from './config.js';

export function identityRoutes(
  ctx: ServerContext,
  config: IdentityConfig = readIdentityConfig(),
): Hono {
  ctx.records.db.db.exec(IDENTITY_SEEN_SCHEMA);
  installHooks(ctx);

  // The two instances recognise each other, so a citizen of one is a visitor in the other.
  let federation: Promise<void> | null = null;
  const api = newApi();
  api.use('*', async (_c, next) => {
    // Checked on every request, so a reset of the demo does not lose the recognition.
    federation ??= ensureFederation(ctx.records).finally(() => {
      federation = null;
    });
    await federation;
    await next();
  });

  api.route('/', verifyRoutes(ctx));
  api.route(
    '/',
    recoveryRoutes(ctx, {
      waitSeconds: config.recoveryWaitSeconds,
      allowSkip: config.recoveryAllowSkip,
    }),
  );
  api.route('/', directoryRoutes(ctx));

  const timer = setInterval(() => {
    expireAnonymousIdentities(ctx, config).catch((error: unknown) =>
      console.error('Zánik anonymních identit selhal:', error),
    );
  }, config.expiryIntervalSeconds * 1000);
  timer.unref();

  return api;
}

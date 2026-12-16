/**
 * Expiry of anonymous identities: an anonymous identity that was not used for
 * the set time loses its keys. What it published stays (records are not
 * deleted by this); only new records with the keys are refused.
 */
import type { ServerContext } from '../registry.js';
import type { IdentityConfig } from './config.js';
import { isAnonymousEverywhere } from './hooks.js';

export const IDENTITY_SEEN_SCHEMA = `
CREATE TABLE IF NOT EXISTS identity_seen (
  identity TEXT PRIMARY KEY,
  seen_at INTEGER NOT NULL
);`;

/** Locks the keys of anonymous identities unused for `ttl`. Returns the locked identities. */
export async function expireAnonymousIdentities(
  ctx: ServerContext,
  config: IdentityConfig,
): Promise<string[]> {
  const { records } = ctx;
  const now = records.now();
  const limit = now - config.anonymousTtlSeconds * 1000;
  const rows = records.db.all<{
    identity: string;
    key: string;
    added_at: number;
    seen_at: number | null;
  }>(
    `SELECT k.identity AS identity, k.key AS key, k.added_at AS added_at, s.seen_at AS seen_at
       FROM keys k LEFT JOIN identity_seen s ON s.identity = k.identity
      WHERE k.revoked_at IS NULL`,
  );
  const lastUse = new Map<string, number>();
  const keysOf = new Map<string, string[]>();
  for (const row of rows) {
    lastUse.set(
      row.identity,
      Math.max(lastUse.get(row.identity) ?? 0, row.seen_at ?? 0, row.added_at),
    );
    keysOf.set(row.identity, [...(keysOf.get(row.identity) ?? []), row.key]);
  }
  const expired: string[] = [];
  const instance = records.config.instances[0]?.id;
  if (!instance) return expired;
  for (const [identity, used] of lastUse) {
    if (used > limit || !isAnonymousEverywhere(ctx, identity)) continue;
    for (const key of keysOf.get(identity) ?? []) {
      await records.signAs(
        { instance },
        'keyRevocation',
        { identity, key, reason: 'other' },
        { instance, expiresAt: null },
      );
    }
    expired.push(identity);
  }
  return expired;
}

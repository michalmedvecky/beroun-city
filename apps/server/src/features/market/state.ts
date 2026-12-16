/**
 * Reading the market state from the records: offers, permits, usage and the
 * counts that are public (exchanges and thanks).
 */
import { RecordTypes, type BodyOf, type SignedRecord } from '@beroun/records';
import type { RecordRow } from '../../records/db.js';
import type { RecordService } from '../../records/index.js';
import { latestCredential } from '../identity/state.js';

export type OfferRecord = SignedRecord<string, BodyOf<'offer'>>;

export interface OfferView {
  hash: string;
  row: RecordRow;
  record: OfferRecord;
}

function isLive(row: RecordRow | undefined, now: number): row is RecordRow {
  return (
    !!row &&
    row.status === 'active' &&
    row.json !== null &&
    (row.expires_at === null || row.expires_at > now)
  );
}

/** An offer that is still shown, or null. */
export function liveOffer(records: RecordService, hash: string): OfferView | null {
  const row = records.row(hash);
  if (!isLive(row, records.now()) || row.type !== RecordTypes.offer.type) return null;
  return { hash, row, record: JSON.parse(row.json as string) as OfferRecord };
}

/** An offer in any state, as long as its body was not purged. For exchanges after expiry. */
export function knownOffer(records: RecordService, hash: string): OfferView | null {
  const row = records.row(hash);
  if (!row || row.type !== RecordTypes.offer.type || row.json === null) return null;
  return { hash, row, record: JSON.parse(row.json) as OfferRecord };
}

export interface PermitView {
  hash: string;
  seq: number;
  record: SignedRecord<string, BodyOf<'permit'>>;
}

/** Permits of an offer that are still valid (not expired, not retracted). */
export function permitsOf(records: RecordService, offer: string): PermitView[] {
  return records.db
    .all<{ hash: string; seq: number; json: string }>(
      `SELECT hash, seq, json FROM records WHERE type = :type AND subject = :offer
         AND status = 'active' AND json IS NOT NULL AND (expires_at IS NULL OR expires_at > :now)
       ORDER BY seq`,
      { type: RecordTypes.permit.type, offer, now: records.now() },
    )
    .map((row) => ({
      hash: row.hash,
      seq: row.seq,
      record: JSON.parse(row.json) as PermitView['record'],
    }));
}

export function permitByHash(records: RecordService, hash: string): PermitView | null {
  const row = records.row(hash);
  if (!isLive(row, records.now()) || row.type !== RecordTypes.permit.type) return null;
  return {
    hash,
    seq: row.seq,
    record: JSON.parse(row.json as string) as PermitView['record'],
  };
}

export type UsageRecord = SignedRecord<string, BodyOf<'usage'>>;

/** The latest usage record of each permit that `owner` signed. */
export function latestUsages(
  records: RecordService,
  filter: { owner?: string; offer?: string; permit?: string },
): UsageRecord[] {
  const where = ['type = :type', "status = 'active'", 'json IS NOT NULL'];
  const params: Record<string, string | number> = { type: RecordTypes.usage.type };
  if (filter.owner) {
    where.push('author = :owner');
    params.owner = filter.owner;
  }
  if (filter.offer) {
    where.push('subject = :offer');
    params.offer = filter.offer;
  }
  const rows = records.db.all<{ json: string }>(
    `SELECT json FROM records WHERE ${where.join(' AND ')} ORDER BY seq DESC`,
    params,
  );
  const latest = new Map<string, UsageRecord>();
  for (const row of rows) {
    const record = JSON.parse(row.json) as UsageRecord;
    if (filter.permit && record.body.permit !== filter.permit) continue;
    if (!latest.has(record.body.permit)) latest.set(record.body.permit, record);
  }
  return [...latest.values()];
}

/** Charging that ended but that the owner did not mark as paid yet. */
export function unpaidUsage(
  records: RecordService,
  owner: string,
  holder: string,
): UsageRecord | null {
  return (
    latestUsages(records, { owner }).find(
      (usage) => usage.body.holder === holder && usage.body.status === 'ended',
    ) ?? null
  );
}

const CHILD_GROUPS = new Set(['under13', '13to15']);

/** A child account under 15 (any instance says so). */
export function isChildUnder15(records: RecordService, identity: string): boolean {
  return records.config.instances.some((instance) => {
    const credential = latestCredential(records, identity, instance.id);
    return !!credential?.ageGroup && CHILD_GROUPS.has(credential.ageGroup);
  });
}

export interface MarketStats {
  identity: string;
  /** Exchanges that both sides confirmed. */
  exchanges: number;
  /** Thanks received. */
  thanks: number;
}

interface ExchangeRow {
  author: string;
  json: string;
}

/**
 * Public counts per identity. Exchanges are not public, the count is: an
 * exchange counts when both sides wrote it for the same offer. The server reads
 * the private records to count (the demo says so in the x-ray).
 */
export function marketStats(records: RecordService, identities: readonly string[]): MarketStats[] {
  const wanted = new Set(identities);
  const rows = records.db.all<ExchangeRow>(
    `SELECT author, json FROM records WHERE type = :type AND status = 'active' AND json IS NOT NULL
       AND (expires_at IS NULL OR expires_at > :now)`,
    { type: RecordTypes.exchange.type, now: records.now() },
  );
  const written = new Set<string>();
  const parsed: { author: string; offer: string; counterpart: string; thanks: boolean }[] = [];
  for (const row of rows) {
    const { body } = JSON.parse(row.json) as SignedRecord<string, BodyOf<'exchange'>>;
    parsed.push({
      author: row.author,
      offer: body.offer,
      counterpart: body.counterpart,
      thanks: body.thanks === true,
    });
    written.add(`${row.author}|${body.offer}|${body.counterpart}`);
  }
  const stats = new Map<string, MarketStats>(
    identities.map((identity) => [identity, { identity, exchanges: 0, thanks: 0 }]),
  );
  const counted = new Set<string>();
  for (const entry of parsed) {
    const mutual = written.has(`${entry.counterpart}|${entry.offer}|${entry.author}`);
    if (!mutual) continue;
    if (wanted.has(entry.author)) {
      const key = `${entry.author}|${entry.offer}`;
      if (!counted.has(key)) {
        counted.add(key);
        (stats.get(entry.author) as MarketStats).exchanges += 1;
      }
    }
    const thanksKey = `${entry.author}|${entry.offer}|thanks`;
    if (entry.thanks && wanted.has(entry.counterpart) && !counted.has(thanksKey)) {
      counted.add(thanksKey);
      (stats.get(entry.counterpart) as MarketStats).thanks += 1;
    }
  }
  return [...stats.values()];
}

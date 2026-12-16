/**
 * Live events for the display (package 14).
 *
 * The display polls this list. Every event is built here on the server from
 * public records only, and it carries only what may be shown on a projector:
 * nicknames, titles, places. A private message becomes "a message was sent",
 * with no content, no names and no conversation. Other non-public records are
 * never turned into events. A vote is shown only as a count of ballots.
 */
import { RecordTypes, type BodyOf, type SignedRecord } from '@beroun/records';
import type { RecordService } from '../../records/index.js';

export type DisplayEventKind =
  'identity' | 'vote' | 'defect' | 'post' | 'friends' | 'message' | 'badge' | 'offer';

export interface DisplayEvent {
  seq: number;
  kind: DisplayEventKind;
  instance: string;
  instanceName: string;
  at: string;
  /** One sentence for the screen, Czech. Never contains private content. */
  text: string;
  /** Approximate place, for defects and offers (degrees). */
  lat?: number;
  lon?: number;
  /** Ballots issued in the poll so far (for votes). */
  count?: number;
}

const TYPES: Record<string, DisplayEventKind> = {
  [RecordTypes.identity.type]: 'identity',
  [RecordTypes.ballotIssuance.type]: 'vote',
  [RecordTypes.defect.type]: 'defect',
  [RecordTypes.post.type]: 'post',
  [RecordTypes.friendship.type]: 'friends',
  [RecordTypes.messageEnvelope.type]: 'message',
  [RecordTypes.badge.type]: 'badge',
  [RecordTypes.offer.type]: 'offer',
};

const DEFECT_LABELS: Record<string, string> = {
  road: 'rozbitou silnici',
  light: 'nesvítící lampu',
  waste: 'nepořádek',
  greenery: 'problém se zelení',
  playground: 'rozbité hřiště',
  vandalism: 'poničené místo',
  other: 'závadu',
};

const OFFER_LABELS: Record<string, string> = {
  lend: 'půjčí',
  give: 'daruje',
  sell: 'prodává',
  want: 'shání',
  ride: 'nabízí spolujízdu',
  parking: 'nabízí stání',
  charging: 'nabízí nabíjení',
};

interface Row {
  seq: number;
  type: string;
  instance: string;
  author: string;
  acting_for: string | null;
  visibility: string;
  received_at: number;
  status: string;
  json: string | null;
}

/** Public nickname of an identity, or the name of an institution. */
export function publicName(records: RecordService, identity: string): string {
  const row = records.db.get<{ json: string }>(
    `SELECT json FROM records WHERE type = :type AND author = :author AND visibility = 'public'
       AND status = 'active' AND json IS NOT NULL ORDER BY seq DESC LIMIT 1`,
    { type: RecordTypes.identity.type, author: identity },
  );
  if (!row) return 'Někdo';
  const body = (JSON.parse(row.json) as SignedRecord<string, BodyOf<'identity'>>).body;
  return body.nickname?.trim() || 'Někdo';
}

function institutionName(records: RecordService, id: string): string {
  const row = records.institution(id);
  if (!row?.json) return 'Instituce';
  return (JSON.parse(row.json) as SignedRecord<string, BodyOf<'institution'>>).body.name;
}

function authorName(records: RecordService, row: Row): string {
  return row.acting_for
    ? institutionName(records, row.acting_for)
    : publicName(records, row.author);
}

function short(text: string, max = 60): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function point(location: unknown): { lat?: number; lon?: number } {
  const p = location as { lat?: number; lon?: number } | undefined;
  if (typeof p?.lat !== 'number' || typeof p.lon !== 'number') return {};
  // Points are stored in microdegrees.
  return { lat: p.lat / 1e6, lon: p.lon / 1e6 };
}

function toEvent(records: RecordService, row: Row): DisplayEvent | null {
  const kind = TYPES[row.type];
  if (!kind || !row.json || row.status !== 'active') return null;
  const base = {
    seq: row.seq,
    kind,
    instance: row.instance,
    instanceName: records.instanceName(row.instance),
    at: new Date(row.received_at).toISOString(),
  };
  // Private messages: only that one was sent. Nothing from the record leaves.
  if (kind === 'message') {
    if (row.author.startsWith('did:demo:agent:')) return null;
    return { ...base, text: 'Někdo poslal soukromou zprávu. Obsah ani jména displej nezná.' };
  }
  if (row.visibility !== 'public') return null;
  const record = JSON.parse(row.json) as SignedRecord;
  const body = record.body as Record<string, unknown>;
  switch (kind) {
    case 'identity':
      return { ...base, text: `${short(String(body.nickname ?? 'Někdo'), 40)} je tu nově` };
    case 'vote': {
      const poll = String(body.poll ?? '');
      const { count } = records.db.get<{ count: number }>(
        'SELECT COUNT(*) AS count FROM records WHERE type = :type AND subject = :poll AND seq <= :seq',
        { type: RecordTypes.ballotIssuance.type, poll, seq: row.seq },
      ) ?? { count: 0 };
      const pollRow = records.row(poll);
      const title = pollRow?.json
        ? (JSON.parse(pollRow.json) as SignedRecord<string, BodyOf<'poll'>>).body.title
        : 'hlasování';
      return { ...base, count, text: `Další hlas: ${short(title, 50)} (${count} celkem)` };
    }
    case 'defect':
      return {
        ...base,
        ...point(body.location),
        text: `${authorName(records, row)} nahlásil(a) ${DEFECT_LABELS[String(body.kind)] ?? 'závadu'}`,
      };
    case 'post':
      return { ...base, text: `${authorName(records, row)} přidal(a) příspěvek` };
    case 'friends': {
      const friend = String(body.friend ?? '');
      // Friends only when both wrote it: the second record is the moment.
      const back = records.db.get<{ seq: number }>(
        `SELECT seq FROM records WHERE type = :type AND author = :friend AND subject = :me
           AND status = 'active' AND seq < :seq LIMIT 1`,
        { type: RecordTypes.friendship.type, friend, me: row.author, seq: row.seq },
      );
      if (!back) return null;
      return {
        ...base,
        text: `${publicName(records, row.author)} a ${publicName(records, friend)} jsou kámoši`,
      };
    }
    case 'badge':
      return { ...base, text: `${publicName(records, row.author)} získal(a) odznak` };
    case 'offer':
      return {
        ...base,
        ...point(body.area),
        text: `${authorName(records, row)} ${OFFER_LABELS[String(body.kind)] ?? 'nabízí'}: ${short(String(body.title ?? ''), 50)}`,
      };
  }
  return null;
}

/** The newest sequence number in the database. */
export function lastSeq(records: RecordService): number {
  return (
    records.db.get<{ last: number | null }>('SELECT MAX(seq) AS last FROM records', {})?.last ?? 0
  );
}

/**
 * Events after `afterSeq`, oldest first. Without `afterSeq` the latest few.
 * Records up to `sinceSeq` (the starting world after a reset or a start of the
 * server) are not events of the room and stay out.
 */
export function displayEvents(
  records: RecordService,
  afterSeq: number | null,
  limit = 40,
  sinceSeq = 0,
): { events: DisplayEvent[]; last: number } {
  const types = Object.keys(TYPES);
  const params: Record<string, string | number> = { limit };
  types.forEach((type, i) => (params[`t${i}`] = type));
  const typeList = types.map((_, i) => `:t${i}`).join(', ');
  const last = lastSeq(records);
  let rows: Row[];
  if (afterSeq === null) {
    rows = records.db
      .all<Row>(
        `SELECT seq, type, instance, author, acting_for, visibility, received_at, status, json
           FROM records WHERE type IN (${typeList}) AND seq > :since
           ORDER BY seq DESC LIMIT :limit`,
        { ...params, limit: limit * 3, since: sinceSeq },
      )
      .reverse();
  } else {
    rows = records.db.all<Row>(
      `SELECT seq, type, instance, author, acting_for, visibility, received_at, status, json
         FROM records WHERE type IN (${typeList}) AND seq > :after ORDER BY seq ASC LIMIT :limit`,
      { ...params, after: Math.max(afterSeq, sinceSeq) },
    );
  }
  const events = rows
    .map((row) => toEvent(records, row))
    .filter((event): event is DisplayEvent => event !== null);
  return {
    events: afterSeq === null ? events.slice(-12) : events,
    last: afterSeq === null || rows.length < limit ? last : (rows.at(-1)?.seq ?? afterSeq),
  };
}

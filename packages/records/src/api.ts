/**
 * Shapes of the server's record API, shared by the server and the client.
 * The routes are described in README.md.
 */
import type { SignedRecord } from './envelope.js';

/**
 * - `active`: shown in reads.
 * - `expired`: past its expiry, no longer shown; the body is still stored until purge.
 * - `retracted`: the author called expiry early.
 * - `takenDown`: removed by a takedown record of the city; body deleted.
 * - `purged`: body and files deleted after the grace period; only the hash is left.
 */
export type RecordStatus = 'active' | 'expired' | 'retracted' | 'takenDown' | 'purged';

/** One record as the server returns it. */
export interface RecordItem<R extends SignedRecord = SignedRecord> {
  /** The record's address: SHA-256 of its canonical form. */
  hash: string;
  record: R;
  /** Instance id, repeated from the record, and its name, so every item says where it is from. */
  instance: string;
  instanceName: string;
  /** When the server accepted it (server clock). */
  receivedAt: string;
  /** When it entered a checkpoint: the time the record is valid from. Null while waiting (up to a minute). */
  validFrom: string | null;
  /** Sequence number of that checkpoint in its instance. */
  checkpoint: number | null;
  status: 'active';
}

/** Answer for a hash that is not active any more. The hash stays in the checkpoint. */
export interface RecordTombstone {
  hash: string;
  status: Exclude<RecordStatus, 'active'>;
  instance: string;
  receivedAt: string;
  validFrom: string | null;
  checkpoint: number | null;
  /** For a takedown: the public reason and the hash of the takedown record. */
  reason?: string;
  by?: string;
}

export interface RecordQuery {
  /** One or more type names (NSID). */
  type?: string | string[];
  /** One or more instance ids. Default: all instances. */
  instance?: string | string[];
  author?: string;
  actingFor?: string;
  /** Value of the type's subject field, e.g. the post a reaction belongs to. */
  subject?: string;
  /** Received at or after (ISO). */
  since?: string;
  /** Received before (ISO). */
  until?: string;
  /** Area in degrees: [minLon, minLat, maxLon, maxLat]. Only types with a geo field. */
  bbox?: [number, number, number, number];
  /** Default 50, at most 200. */
  limit?: number;
  /** From the previous page. */
  cursor?: string;
  /** Default `newest`. */
  order?: 'newest' | 'oldest';
}

export interface QueryResult {
  items: RecordItem[];
  /** Pass as `cursor` for the next page; null on the last page. */
  cursor: string | null;
}

export interface FileInfo {
  hash: string;
  mimeType: string;
  size: number;
}

/** Error body of every refused request. */
export interface ApiErrorBody {
  error: string;
  /** For people, in Czech. */
  message: string;
  issues?: { path: string; message: string }[];
}

export interface InstanceInfo {
  id: string;
  name: string;
  did: string;
  /** Public root key of the instance. In the demo one key from an environment variable. */
  key: string;
  /** Instances this one recognises, with scopes. */
  recognizes: { instance: string; scopes: string[] }[];
}

export interface AgentInfo {
  role: string;
  did: string;
  key: string;
  types: string[];
}

export interface IdentityInfo {
  identity: string;
  keys: { key: string; addedAt: string; revokedAt: string | null }[];
  /** Effective tier per instance, with the reason. */
  tiers: Record<
    string,
    { tier: string; via: 'none' | 'credential' | 'recognition'; credential?: string }
  >;
  memberships: { institution: string; role: string; title?: string }[];
}

export interface CheckpointInfo {
  instance: string;
  seq: number;
  hash: string;
  issuedAt: string;
  count: number;
  /** Path of the checkpoint file under /api/checkpoints. */
  url: string;
}

/** One SSE message on /api/records/stream, event name `record`. */
export type StreamMessage = RecordItem;

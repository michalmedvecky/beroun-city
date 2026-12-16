/**
 * SQLite storage of records, through Node's built-in `node:sqlite`
 * (no native module to build). The full signed record is kept as JSON; the
 * columns next to it are indexes that can be rebuilt from the records.
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

export interface RecordRow {
  seq: number;
  hash: string;
  type: string;
  instance: string;
  author: string;
  acting_for: string | null;
  device_key: string;
  subject: string | null;
  visibility: string;
  created_at: number;
  expires_at: number | null;
  received_at: number;
  checkpoint_seq: number | null;
  checkpointed_at: number | null;
  lat: number | null;
  lon: number | null;
  status: 'active' | 'retracted' | 'takenDown' | 'purged';
  hidden_at: number | null;
  hidden_by: string | null;
  reason: string | null;
  json: string | null;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS records (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  hash TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL,
  instance TEXT NOT NULL,
  author TEXT NOT NULL,
  acting_for TEXT,
  device_key TEXT NOT NULL,
  subject TEXT,
  visibility TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER,
  received_at INTEGER NOT NULL,
  checkpoint_seq INTEGER,
  checkpointed_at INTEGER,
  lat REAL,
  lon REAL,
  status TEXT NOT NULL DEFAULT 'active',
  hidden_at INTEGER,
  hidden_by TEXT,
  reason TEXT,
  json TEXT
);
CREATE INDEX IF NOT EXISTS records_type ON records (type, seq);
CREATE INDEX IF NOT EXISTS records_author ON records (author, type, received_at);
CREATE INDEX IF NOT EXISTS records_subject ON records (subject, type);
CREATE INDEX IF NOT EXISTS records_pending ON records (instance, checkpoint_seq);
CREATE INDEX IF NOT EXISTS records_expiry ON records (expires_at);
CREATE INDEX IF NOT EXISTS records_geo ON records (lat, lon);
CREATE TABLE IF NOT EXISTS record_audience (
  hash TEXT NOT NULL,
  member TEXT NOT NULL,
  PRIMARY KEY (hash, member)
);
CREATE INDEX IF NOT EXISTS record_audience_member ON record_audience (member);
CREATE TABLE IF NOT EXISTS record_media (
  hash TEXT NOT NULL,
  file TEXT NOT NULL,
  PRIMARY KEY (hash, file)
);
CREATE INDEX IF NOT EXISTS record_media_file ON record_media (file);
CREATE TABLE IF NOT EXISTS files (
  hash TEXT PRIMARY KEY,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  uploaded_at INTEGER NOT NULL,
  uploader TEXT,
  used INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS keys (
  key TEXT PRIMARY KEY,
  identity TEXT NOT NULL,
  added_at INTEGER NOT NULL,
  revoked_at INTEGER,
  record TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS keys_identity ON keys (identity);
CREATE TABLE IF NOT EXISTS checkpoints (
  instance TEXT NOT NULL,
  seq INTEGER NOT NULL,
  hash TEXT NOT NULL,
  issued_at INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (instance, seq)
);
`;

export type Params = Record<string, SQLInputValue>;

export class RecordDb {
  readonly db: DatabaseSync;

  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec(
      'PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;',
    );
    this.db.exec(SCHEMA);
  }

  all<T>(sql: string, params: Params = {}): T[] {
    return this.db.prepare(sql).all(params) as T[];
  }

  get<T>(sql: string, params: Params = {}): T | undefined {
    return this.db.prepare(sql).get(params) as T | undefined;
  }

  run(sql: string, params: Params = {}): { changes: number | bigint } {
    return this.db.prepare(sql).run(params);
  }

  transaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  /** Deletes everything. For `pnpm reset` (package 04) and tests. */
  clear(): void {
    this.db.exec(
      'DELETE FROM records; DELETE FROM record_audience; DELETE FROM record_media; DELETE FROM files; DELETE FROM keys; DELETE FROM checkpoints; DELETE FROM sqlite_sequence;',
    );
  }

  close(): void {
    this.db.close();
  }
}

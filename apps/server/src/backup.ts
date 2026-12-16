/**
 * Backups of the database (package 15). The SQLite online backup copies a
 * consistent snapshot while the server is running. Photos and videos are
 * content-addressed files that never change; they are copied by `tools/ops`
 * (or live in an S3 bucket with its own versioning).
 */
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { backup, type DatabaseSync } from 'node:sqlite';
import type { RecordsConfig } from './config.js';
import type { RecordService } from './records/index.js';

const NAME = /^records-\d{8}-\d{6}\.sqlite$/;

export function backupStamp(date = new Date()): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, '')
    .replace('T', '-');
}

/** Writes a snapshot of `source` to `file`. Returns the number of pages copied. */
export async function snapshotDatabase(source: DatabaseSync, file: string): Promise<number> {
  return backup(source, file);
}

/** Keeps the newest `keep` snapshots in `dir`, deletes the rest. Returns what was deleted. */
export function pruneBackups(dir: string, keep: number): string[] {
  const names = readdirSync(dir)
    .filter((name) => NAME.test(name))
    .sort();
  const old = names.slice(0, Math.max(names.length - keep, 0));
  for (const name of old) rmSync(join(dir, name), { force: true });
  return old;
}

export interface BackupJobConfig {
  enabled: boolean;
  intervalSeconds: number;
  keep: number;
  dir: string;
}

export function readBackupConfig(
  records: RecordsConfig,
  env: NodeJS.ProcessEnv = process.env,
): BackupJobConfig {
  const hours = Number(env.BACKUP_INTERVAL_HOURS ?? 24);
  const keep = Number(env.BACKUP_KEEP ?? 7);
  if (!Number.isFinite(hours) || hours <= 0)
    throw new Error('Neplatná hodnota BACKUP_INTERVAL_HOURS');
  if (!Number.isInteger(keep) || keep < 1) throw new Error('Neplatná hodnota BACKUP_KEEP');
  return {
    // A snapshot only makes sense for a database on disk.
    enabled:
      env.BACKUP_ENABLED !== 'false' && !!records.dataDir && records.databaseFile !== ':memory:',
    intervalSeconds: Math.round(hours * 3600),
    keep,
    dir: env.BACKUP_DIR ?? join(records.dataDir ?? '.', 'backups'),
  };
}

/** Takes a snapshot at start-up when the newest one is older than the interval, then every interval. */
export function startBackupJob(
  records: RecordService,
  config: BackupJobConfig,
  log: (message: string) => void = console.log,
): () => void {
  if (!config.enabled) return () => {};
  mkdirSync(config.dir, { recursive: true });
  const run = async () => {
    try {
      const file = join(config.dir, `records-${backupStamp()}.sqlite`);
      await snapshotDatabase(records.db.db, file);
      const removed = pruneBackups(config.dir, config.keep);
      log(
        `Záloha databáze: ${file}${removed.length ? `, smazáno starých: ${removed.length}` : ''}`,
      );
    } catch (error) {
      console.error('Záloha databáze se nepovedla', error);
    }
  };
  const newest = readdirSync(config.dir)
    .filter((name) => NAME.test(name))
    .sort()
    .pop();
  const age = newest
    ? Date.now() -
      Date.parse(
        newest.replace(
          /^records-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})\.sqlite$/,
          '$1-$2-$3T$4:$5:$6Z',
        ),
      )
    : Infinity;
  const first = age >= config.intervalSeconds * 1000 ? setTimeout(() => void run(), 5000) : null;
  const timer = setInterval(() => void run(), config.intervalSeconds * 1000);
  timer.unref();
  first?.unref();
  return () => {
    if (first) clearTimeout(first);
    clearInterval(timer);
  };
}

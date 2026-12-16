/**
 * Full backup of a data folder (database snapshot, files, keys, lists, imported content)
 * into one .tar.gz, and restore from it. Needs the `tar` command (GNU or BSD).
 */
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { backupStamp, pruneBackups, snapshotDatabase } from '@beroun/server/tooling';

function tar(args: string[]): void {
  const result = spawnSync('tar', args, { stdio: ['ignore', 'inherit', 'inherit'] });
  if (result.status !== 0) throw new Error(`tar selhal (${result.status}): tar ${args.join(' ')}`);
}

export interface BackupResult {
  archive: string;
  bytes: number;
  records: number;
}

/** Safe while the server runs: the database is copied by the SQLite online backup. */
export async function backupData(
  dataDir: string,
  databaseFile: string,
  outDir: string,
  keep = 14,
): Promise<BackupResult> {
  if (!existsSync(databaseFile)) throw new Error(`Databáze ${databaseFile} neexistuje.`);
  mkdirSync(outDir, { recursive: true });
  const staging = mkdtempSync(join(tmpdir(), 'beroun-backup-'));
  try {
    const snapshot = join(staging, 'records.sqlite');
    const source = new DatabaseSync(databaseFile, { readOnly: true });
    let records = 0;
    try {
      await snapshotDatabase(source, snapshot);
      records = Number(
        (source.prepare('SELECT COUNT(*) AS n FROM records').get() as { n: number }).n,
      );
    } finally {
      source.close();
    }
    const archive = resolve(outDir, `beroun-demo-${backupStamp()}.tar.gz`);
    tar([
      '-czf',
      archive,
      '--exclude=./records.sqlite',
      '--exclude=./records.sqlite-wal',
      '--exclude=./records.sqlite-shm',
      '--exclude=./backups',
      '-C',
      dataDir,
      '.',
      '-C',
      staging,
      'records.sqlite',
    ]);
    // Old archives out (the pattern differs from the in-server snapshots on purpose).
    const names = readdirSync(outDir)
      .filter((name) => /^beroun-demo-\d{8}-\d{6}\.tar\.gz$/.test(name))
      .sort();
    for (const name of names.slice(0, Math.max(names.length - keep, 0))) {
      rmSync(join(outDir, name), { force: true });
    }
    return { archive, bytes: statSync(archive).size, records };
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}

export interface RestoreResult {
  records: number;
  movedAside: string | null;
}

/** The server must be stopped. An existing data folder is moved aside, never deleted. */
export function restoreData(archive: string, dataDir: string): RestoreResult {
  if (!existsSync(archive)) throw new Error(`Archiv ${archive} neexistuje.`);
  let movedAside: string | null = null;
  if (existsSync(dataDir) && readdirSync(dataDir).length) {
    movedAside = `${dataDir}.pred-obnovou-${backupStamp()}`;
    renameSync(dataDir, movedAside);
  }
  mkdirSync(dataDir, { recursive: true });
  tar(['-xzf', archive, '-C', dataDir]);
  const file = join(dataDir, 'records.sqlite');
  if (!existsSync(file)) throw new Error('V archivu chybí records.sqlite.');
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const check = db.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
    if (check.integrity_check !== 'ok')
      throw new Error(`Databáze je poškozená: ${check.integrity_check}`);
    const { n } = db.prepare('SELECT COUNT(*) AS n FROM records').get() as { n: number };
    return { records: Number(n), movedAside };
  } finally {
    db.close();
  }
}

export { pruneBackups };

import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { backupData, restoreData } from './archive.js';

describe('backup and restore', () => {
  it('brings back the database, files and keys, and moves the old folder aside', async () => {
    const root = mkdtempSync(join(tmpdir(), 'beroun-ops-'));
    const data = join(root, 'data');
    mkdirSync(join(data, 'files'), { recursive: true });
    writeFileSync(join(data, 'files', 'abc'), 'photo');
    writeFileSync(join(data, 'keys.json'), '{"k":1}');
    const db = new DatabaseSync(join(data, 'records.sqlite'));
    db.exec(
      'PRAGMA journal_mode = WAL; CREATE TABLE records (x INTEGER); INSERT INTO records VALUES (1),(2),(3);',
    );
    const made = await backupData(data, join(data, 'records.sqlite'), join(root, 'out'), 2);
    expect(made.records).toBe(3);
    db.exec('INSERT INTO records VALUES (4)'); // later change, must not be in the backup
    db.close();
    writeFileSync(join(data, 'files', 'abc'), 'damaged');

    const restored = restoreData(made.archive, data);
    expect(restored.records).toBe(3);
    expect(restored.movedAside).not.toBeNull();
    expect(readFileSync(join(data, 'files', 'abc'), 'utf8')).toBe('photo');
    expect(readFileSync(join(data, 'keys.json'), 'utf8')).toBe('{"k":1}');
    expect(existsSync(restored.movedAside as string)).toBe(true);
  });
});

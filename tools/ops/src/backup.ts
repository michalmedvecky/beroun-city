/**
 * pnpm backup [--out <folder>] [--keep 14]: one archive with the whole data folder.
 * Safe while the server runs. The archive holds the generated keys (keys.json) when
 * the keys are not in the environment: guard it like a password.
 */
import { loadDotEnv, readRecordsConfig } from '@beroun/server/tooling';
import { fromCwd, parseArgs } from './args.js';
import { backupData } from './archive.js';

loadDotEnv();
const args = parseArgs(process.argv.slice(2));
const config = readRecordsConfig();
if (!config.dataDir) throw new Error('DATA_DIR není nastavené.');
const out = args.get('out') ?? process.env.BACKUP_OUT ?? `${config.dataDir}/backups/archives`;
const result = await backupData(
  config.dataDir,
  config.databaseFile,
  fromCwd(out),
  Number(args.get('keep') ?? 14),
);
console.log(
  `Záloha ${result.archive} (${(result.bytes / 1e6).toFixed(1)} MB, ${result.records} záznamů)`,
);
if (config.storage.kind === 's3') {
  console.log(
    'Pozor: fotky a videa jsou v úložišti S3, tahle záloha je neobsahuje. Zálohuje je úložiště (verze, kopie).',
  );
}

/**
 * pnpm restore <archive>: puts a backup back into DATA_DIR. Stop the server first.
 * The old data folder is moved aside next to it, not deleted.
 */
import { loadDotEnv, readRecordsConfig } from '@beroun/server/tooling';
import { fromCwd } from './args.js';
import { restoreData } from './archive.js';

loadDotEnv();
const archive = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
if (!archive) throw new Error('Použití: pnpm restore <archiv.tar.gz>');
const config = readRecordsConfig();
if (!config.dataDir) throw new Error('DATA_DIR není nastavené.');
const result = restoreData(fromCwd(archive), config.dataDir);
console.log(`Obnoveno do ${config.dataDir}: ${result.records} záznamů, databáze v pořádku.`);
if (result.movedAside)
  console.log(
    `Původní složka je odložená v ${result.movedAside}. Smaž ji, až bude jasné, že je obnova dobrá.`,
  );
console.log('Teď server spusť znovu.');

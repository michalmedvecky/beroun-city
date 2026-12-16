/**
 * pnpm import [zdroj ...] [--max N] [--urls soubor] [--ruian-file soubor] [--files-only]
 *
 * Reads the town website and open data into data/ (not in git) and turns them
 * into records of the connector. Without a source name it runs all of them.
 * Run it by hand, once, on a machine that can reach the sources.
 */
import { loadDotEnv, openRecordService, readRecordsConfig } from '@beroun/server/tooling';
import { dataDir } from './paths.js';
import { publishImported } from './publish.js';
import { runSources, SOURCE_NAMES, type SourceName } from './run.js';

loadDotEnv();

const argv = process.argv.slice(2);
const names: SourceName[] = [];
const args: { max?: number; urls?: string; ruianFile?: string } = {};
let filesOnly = false;
for (let i = 0; i < argv.length; i++) {
  const a = argv[i] as string;
  if (a === '--max') args.max = Number(argv[++i]);
  else if (a === '--urls') args.urls = argv[++i];
  else if (a === '--ruian-file') args.ruianFile = argv[++i];
  else if (a === '--files-only') filesOnly = true;
  else if ((SOURCE_NAMES as readonly string[]).includes(a)) names.push(a as SourceName);
  else {
    console.error(`Neznámý argument: ${a}\nZdroje: ${SOURCE_NAMES.join(', ')}`);
    process.exit(2);
  }
}

const results = await runSources(names.length ? names : SOURCE_NAMES, {
  base: dataDir(),
  env: process.env,
  args,
  log: (message) => console.log(message),
});

console.log('\nShrnutí:');
for (const r of results)
  console.log(
    `  ${r.source.padEnd(12)} ${r.status.padEnd(8)} ${String(r.items).padStart(6)}  ${r.note}`,
  );

if (!filesOnly) {
  const service = await openRecordService(readRecordsConfig());
  try {
    const stats = await publishImported(service, dataDir());
    console.log('\nZáznamy převzatého obsahu:');
    for (const s of stats) {
      console.log(
        `  ${s.file}: nových ${s.created}, beze změny ${s.unchanged}, nahrazených ${s.replaced}, prošlých ${s.skippedExpired}`,
      );
    }
    if (!stats.length) console.log('  v data/ zatím nic není');
    await service.createCheckpoints();
  } finally {
    service.close();
  }
}

if (results.some((r) => r.status === 'failed')) process.exitCode = 1;

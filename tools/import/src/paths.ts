import { resolve } from 'node:path';
import { repoRoot } from '@beroun/server/tooling';

/** Imported content lives only here, never in git (see `.gitignore`). */
export function dataDir(env: NodeJS.ProcessEnv = process.env): string {
  return resolve(env.DATA_DIR ?? resolve(repoRoot, 'data'));
}

/** Content of the town website: news, calendar, pages, resolutions, board. */
export function importDir(base = dataDir()): string {
  return resolve(base, 'import');
}

/** Open data: transport, addresses, places, contracts. */
export function openDir(base = dataDir()): string {
  return resolve(base, 'open');
}

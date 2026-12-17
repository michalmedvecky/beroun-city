/**
 * Seed and reset of the demo.
 *
 * `populate` fills an empty database: the fictional world, placeholders for the
 * town-website content that has not been imported, and the imported content
 * from data/ (when present). `resetDemo` empties the database and the files first.
 * Imported content in data/import and data/open is never touched.
 */
import { importedKindsPresent, publishImported, type PublishStats } from '@beroun/import';
import type { RecordService } from '@beroun/server/tooling';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { loadSeedPhotos } from './photos.js';
import { seedWorld } from './build.js';
import type { SeedManifest } from './manifest.js';
import type { PlaceholderKind } from './placeholders.js';

export type DemoService = Pick<
  RecordService,
  | 'now'
  | 'ingest'
  | 'instanceSigner'
  | 'agentSigner'
  | 'putFile'
  | 'config'
  | 'createCheckpoints'
  | 'query'
  | 'signAs'
  | 'clearAll'
  | 'ensureDelegations'
>;

export interface PopulateOptions {
  /** The data directory (default from the service's configuration). */
  dataDir?: string | null;
  log?: (message: string) => void;
}

const PLACEHOLDER_KINDS: PlaceholderKind[] = [
  'news',
  'page',
  'lifeSituation',
  'form',
  'contact',
  'resolution',
  'board',
];

export interface PopulateResult {
  manifest: SeedManifest;
  published: PublishStats[];
  placeholders: PlaceholderKind[];
}

export class AlreadySeededError extends Error {}

export async function populate(
  service: DemoService,
  options: PopulateOptions = {},
): Promise<PopulateResult> {
  const log = options.log ?? (() => undefined);
  const base = options.dataDir === undefined ? service.config.dataDir : options.dataDir;
  const existing = service.query({ types: ['city.beroun.actor.identity'], limit: 1 }, null);
  if (existing.items.length) {
    throw new AlreadySeededError('Demo už je naplněné. Pro čistý začátek použij pnpm reset.');
  }
  const present = base ? await importedKindsPresent(base) : new Set<string>();
  const placeholders = PLACEHOLDER_KINDS.filter((kind) => !present.has(kind));
  log(
    `Převzatý obsah už v data/ je pro: ${[...present].join(', ') || 'nic'}. Zástupky pro: ${placeholders.join(', ') || 'nic'}.`,
  );
  // Real photos need a data folder to keep them in and are off in tests (SEED_PHOTOS=false).
  const wantPhotos = !!base && process.env.SEED_PHOTOS !== 'false' && !process.env.VITEST;
  const photos = wantPhotos ? await loadSeedPhotos(join(base, 'photos'), log) : [];
  const manifest = await seedWorld(service, { placeholders, photos });
  const published = base ? await publishImported(service, base) : [];
  await service.createCheckpoints();
  if (base) {
    await mkdir(join(base, 'seed'), { recursive: true });
    await writeFile(join(base, 'seed', 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  }
  return { manifest, published, placeholders };
}

/** Empties records, files and checkpoint files, then fills the demo again. */
export async function resetDemo(
  service: DemoService,
  options: PopulateOptions = {},
): Promise<PopulateResult> {
  const base = options.dataDir === undefined ? service.config.dataDir : options.dataDir;
  await service.clearAll();
  if (base) {
    // Only what the server itself wrote. data/import and data/open stay.
    await rm(resolve(base, 'checkpoints'), { recursive: true, force: true });
    await rm(resolve(base, 'seed'), { recursive: true, force: true });
  }
  if (service.config.storage.kind === 'disk') {
    await rm(service.config.storage.dir, { recursive: true, force: true });
  }
  await service.ensureDelegations();
  return populate(service, options);
}

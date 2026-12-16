import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readSecurityConfig, type SecurityConfig } from './security.js';

export interface InstanceConfig {
  /** Stable id used in records, e.g. `beroun`. */
  id: string;
  /** Name for people, e.g. `Beroun`. */
  name: string;
}

export interface S3Config {
  bucket: string;
  region: string;
  endpoint?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  forcePathStyle: boolean;
  prefix: string;
}

export interface RecordsConfig {
  instances: InstanceConfig[];
  /**
   * Directory for the database, files, checkpoints and generated dev keys.
   * Null keeps everything in memory (tests).
   */
  dataDir: string | null;
  /** SQLite file, or `:memory:`. */
  databaseFile: string;
  /** Where photos and videos go. */
  storage: { kind: 'disk'; dir: string } | { kind: 's3'; s3: S3Config } | { kind: 'memory' };
  checkpointIntervalSeconds: number;
  sweepIntervalSeconds: number;
  /** How long after expiry the body and files are deleted. Default 30 days. */
  purgeAfterSeconds: number;
  /** Uploaded files that no record uses are deleted after this. */
  orphanFileSeconds: number;
  maxImageBytes: number;
  maxVideoBytes: number;
  /** Records per author per hour over all types. */
  maxRecordsPerHour: number;
  /** Seeds of instance and agent keys from the environment. Missing ones are generated. */
  keySeeds: Record<string, string>;
}

export interface ServerConfig {
  /** Access code for the closed demo. Never logged, never sent to the client. */
  accessCode: string;
  port: number;
  /** Directory with the built web client, or null when it has not been built. */
  webDistDir: string | null;
  records: RecordsConfig;
  /** Limits and proxy settings (package 15). Defaults when missing, so tests need not set it. */
  security?: SecurityConfig;
}

const here = dirname(fileURLToPath(import.meta.url));
export const repoRoot = resolve(here, '../../..');

/** Loads `.env` from the repository root when it exists. Real environment wins. */
export function loadDotEnv(): void {
  const file = resolve(repoRoot, '.env');
  if (existsSync(file)) process.loadEnvFile(file);
}

function positiveNumber(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`Neplatná hodnota ${name}: ${raw}`);
  return value;
}

/** `beroun:Beroun,kralovy-dvur:Králův Dvůr` */
export function parseInstances(raw: string): InstanceConfig[] {
  const instances = raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [id = '', ...name] = part.split(':');
      if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(id) || !name.join(':').trim()) {
        throw new Error(`Neplatná instance v INSTANCES: ${part}`);
      }
      return { id, name: name.join(':').trim() };
    });
  if (!instances.length) throw new Error('INSTANCES je prázdné.');
  return instances;
}

/** The two demo instances. Override with INSTANCES. */
export const DEFAULT_INSTANCES = 'beroun:Beroun,kralovy-dvur:Králův Dvůr';

/** Environment variable that holds the seed of a key, e.g. INSTANCE_KEY_KRALOVY_DVUR. */
export function keyEnvName(kind: 'instance' | 'agent', id: string): string {
  return `${kind.toUpperCase()}_KEY_${id.toUpperCase().replace(/-/g, '_')}`;
}

export function readRecordsConfig(env: NodeJS.ProcessEnv = process.env): RecordsConfig {
  const instances = parseInstances(env.INSTANCES ?? DEFAULT_INSTANCES);
  const dataDir = resolve(env.DATA_DIR ?? resolve(repoRoot, 'data'));
  const s3Bucket = env.S3_BUCKET?.trim();
  const storage: RecordsConfig['storage'] = s3Bucket
    ? {
        kind: 's3',
        s3: {
          bucket: s3Bucket,
          region: env.S3_REGION ?? 'auto',
          endpoint: env.S3_ENDPOINT || undefined,
          accessKeyId: env.S3_ACCESS_KEY_ID || undefined,
          secretAccessKey: env.S3_SECRET_ACCESS_KEY || undefined,
          forcePathStyle: env.S3_FORCE_PATH_STYLE !== 'false',
          prefix: env.S3_PREFIX ?? 'files/',
        },
      }
    : { kind: 'disk', dir: resolve(dataDir, 'files') };
  const keySeeds: Record<string, string> = {};
  for (const [name, value] of Object.entries(env)) {
    if (/^(INSTANCE|AGENT)_KEY_[A-Z0-9_]+$/.test(name) && value) keySeeds[name] = value;
  }
  return {
    instances,
    dataDir,
    databaseFile: env.DATABASE_FILE ?? resolve(dataDir, 'records.sqlite'),
    storage,
    checkpointIntervalSeconds: positiveNumber(env, 'CHECKPOINT_INTERVAL_SECONDS', 60),
    sweepIntervalSeconds: positiveNumber(env, 'SWEEP_INTERVAL_SECONDS', 60),
    purgeAfterSeconds: positiveNumber(env, 'RECORD_PURGE_AFTER_SECONDS', 30 * 24 * 3600),
    orphanFileSeconds: positiveNumber(env, 'ORPHAN_FILE_SECONDS', 24 * 3600),
    maxImageBytes: positiveNumber(env, 'MAX_IMAGE_BYTES', 10 * 1024 * 1024),
    maxVideoBytes: positiveNumber(env, 'MAX_VIDEO_BYTES', 50 * 1024 * 1024),
    maxRecordsPerHour: positiveNumber(env, 'MAX_RECORDS_PER_HOUR', 600),
    keySeeds,
  };
}

/** Records configuration that keeps everything in memory. For tests. */
export function memoryRecordsConfig(overrides: Partial<RecordsConfig> = {}): RecordsConfig {
  return {
    instances: parseInstances(DEFAULT_INSTANCES),
    dataDir: null,
    databaseFile: ':memory:',
    storage: { kind: 'memory' },
    checkpointIntervalSeconds: 60,
    sweepIntervalSeconds: 60,
    purgeAfterSeconds: 30 * 24 * 3600,
    orphanFileSeconds: 24 * 3600,
    maxImageBytes: 10 * 1024 * 1024,
    maxVideoBytes: 50 * 1024 * 1024,
    maxRecordsPerHour: 600,
    keySeeds: {},
    ...overrides,
  };
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const accessCode = env.DEMO_ACCESS_CODE?.trim();
  if (!accessCode) {
    throw new Error(
      'Chybí proměnná prostředí DEMO_ACCESS_CODE. Zkopíruj .env.example do .env a nastav přístupový kód.',
    );
  }
  const port = Number(env.PORT ?? 8787);
  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`Neplatný PORT: ${env.PORT}`);
  }
  const webDistDir = resolve(env.WEB_DIST_DIR ?? resolve(repoRoot, 'apps/web/dist'));
  return {
    accessCode,
    port,
    webDistDir: existsSync(resolve(webDistDir, 'index.html')) ? webDistDir : null,
    records: readRecordsConfig(env),
    security: readSecurityConfig(env),
  };
}

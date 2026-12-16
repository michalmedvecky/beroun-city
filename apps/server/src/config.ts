import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ServerConfig {
  /** Access code for the closed demo. Never logged, never sent to the client. */
  accessCode: string;
  port: number;
  /** Directory with the built web client, or null when it has not been built. */
  webDistDir: string | null;
}

const here = dirname(fileURLToPath(import.meta.url));
export const repoRoot = resolve(here, '../../..');

/** Loads `.env` from the repository root when it exists. Real environment wins. */
export function loadDotEnv(): void {
  const file = resolve(repoRoot, '.env');
  if (existsSync(file)) process.loadEnvFile(file);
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
  };
}

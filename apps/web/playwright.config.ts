import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

const port = Number(process.env.E2E_PORT ?? 4310);
/** Own server for the presentation test (package 14): it resets the demo, which must not hit other tests. */
const presentationPort = Number(process.env.E2E_PRESENTATION_PORT ?? port + 1000);
/** Test-only code. The real code lives in the environment of the deployment. */
export const E2E_ACCESS_CODE = 'e2e-test-code';
/** Test-only key of the connector agent (32 bytes, base64url): the tests of the city web sign imported content with it. */
/** Test-only code of the presenter (package 14). */
export const E2E_PRESENTER_CODE = 'e2e-presenter-code';
export const E2E_PRESENTATION_URL = `http://localhost:${presentationPort}`;
export const E2E_CONNECTOR_SEED = Buffer.from('cityweb-e2e-connector-key-000001').toString(
  'base64url',
);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    locale: 'cs-CZ',
    serviceWorkers: 'block',
    trace: 'off',
    // A stuck click fails by itself and says what was in the way.
    actionTimeout: 15_000,
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
      : {},
  },
  projects: [
    {
      name: 'mobile-360',
      use: { browserName: 'chromium' },
      testIgnore: /presentation\.spec\.ts/,
    },
    {
      name: 'presentation',
      use: { browserName: 'chromium', baseURL: `http://localhost:${presentationPort}` },
      testMatch: /presentation\.spec\.ts/,
    },
  ],
  // Runs the production server with the built client (pnpm build first).
  webServer: [
    {
      command: 'node ../server/dist/main.js',
      url: `http://localhost:${port}/api/health`,
      reuseExistingServer: !process.env.CI,
      env: {
        // Tests never download photos; the seed keeps its drawn illustrations.
        SEED_PHOTOS: 'false',
        DEMO_ACCESS_CODE: E2E_ACCESS_CODE,
        PORT: String(port),
        AGENT_KEY_CONNECTOR: E2E_CONNECTOR_SEED,
        // A fresh database in memory for every run; files and dev keys in a temp folder.
        DATABASE_FILE: ':memory:',
        DATA_DIR: join(tmpdir(), `beroun-e2e-${port}`),
        // Voting (package 09): low thresholds and a short answer period, so the tests need only a few people.
        VOTING_RESULTS_THRESHOLD: '3',
        PROPOSAL_SIGNATURE_THRESHOLD: '3',
        PROPOSAL_RESPONSE_SECONDS: '8',
      },
    },
    {
      // The presentation test resets and seeds the demo: a server of its own.
      command: 'node ../server/dist/main.js',
      url: `http://localhost:${presentationPort}/api/health`,
      reuseExistingServer: !process.env.CI,
      env: {
        // Tests never download photos; the seed keeps its drawn illustrations.
        SEED_PHOTOS: 'false',
        DEMO_ACCESS_CODE: E2E_ACCESS_CODE,
        PRESENTER_CODE: E2E_PRESENTER_CODE,
        PORT: String(presentationPort),
        DATABASE_FILE: ':memory:',
        DATA_DIR: join(tmpdir(), `beroun-e2e-presentation-${presentationPort}`),
      },
    },
  ],
});

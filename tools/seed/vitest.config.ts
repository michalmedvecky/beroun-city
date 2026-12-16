import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Seeding the whole fictional world takes a few seconds per run.
  test: { testTimeout: 60_000 },
});

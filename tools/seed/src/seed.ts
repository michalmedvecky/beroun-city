/**
 * pnpm seed: fills an empty demo database with the fictional world.
 * Stop the server first (or restart it after), see tools/seed/README.md.
 */
import { loadDotEnv, openRecordService, readRecordsConfig } from '@beroun/server/tooling';
import { AlreadySeededError, populate } from './populate.js';

loadDotEnv();
const started = Date.now();
const service = await openRecordService(readRecordsConfig());
try {
  const { manifest, published, placeholders } = await populate(service, { log: console.log });
  console.log(`Hotovo za ${((Date.now() - started) / 1000).toFixed(1)} s.`);
  console.log(
    `  smyšlených lidí: ${manifest.identities.length}, institucí: ${manifest.institutions.length}`,
  );
  console.log(
    `  záznamů podle typu: ${Object.entries(manifest.stats)
      .map(([k, v]) => `${k} ${v}`)
      .join(', ')}`,
  );
  console.log(`  zástupky převzatého obsahu pro: ${placeholders.join(', ') || 'nic'}`);
  console.log(
    `  převzatý obsah: ${published.map((p) => `${p.file} ${p.created}`).join(', ') || 'žádný'}`,
  );
} catch (error) {
  if (error instanceof AlreadySeededError) {
    console.error(error.message);
    process.exitCode = 1;
  } else throw error;
} finally {
  service.close();
}

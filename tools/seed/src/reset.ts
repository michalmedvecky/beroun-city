/**
 * pnpm reset: returns the demo to its starting state. Empties records, files and
 * checkpoints, seeds again, and publishes the imported content from data/ again.
 * Imported content in data/import and data/open stays as it is.
 */
import { loadDotEnv, openRecordService, readRecordsConfig } from '@beroun/server/tooling';
import { resetDemo } from './populate.js';

loadDotEnv();
const started = Date.now();
const service = await openRecordService(readRecordsConfig());
try {
  const { manifest, published, placeholders } = await resetDemo(service, { log: console.log });
  console.log(`Reset hotový za ${((Date.now() - started) / 1000).toFixed(1)} s.`);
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
} finally {
  service.close();
}

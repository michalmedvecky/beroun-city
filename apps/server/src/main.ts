import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { readBackupConfig, startBackupJob } from './backup.js';
import { loadDotEnv, readConfig } from './config.js';
import { openRecordService, startRecordJobs } from './records/index.js';

loadDotEnv();
const config = readConfig();
const records = await openRecordService(config.records);
const stopRecordJobs = startRecordJobs(records);
const stopBackups = startBackupJob(records, readBackupConfig(config.records));
const stopJobs = () => {
  stopRecordJobs();
  stopBackups();
};
const app = createApp(config, { records });

if (records.keys.generated.length) {
  console.log(
    `Klíče ${records.keys.generated.join(', ')} nejsou v prostředí, používám vygenerované v ${config.records.dataDir}/keys.json. Pro nasazení je nastav v proměnných prostředí.`,
  );
}

const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`Server běží na http://localhost:${info.port}`);
  if (!config.webDistDir) {
    console.log(
      'Sestavený klient nenalezen, server obsluhuje jen /api. Při vývoji použij pnpm dev.',
    );
  }
});

function shutdown() {
  stopJobs();
  server.close();
  // Open SSE connections would keep the process alive.
  setTimeout(() => {
    records.close();
    process.exit(0);
  }, 500).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

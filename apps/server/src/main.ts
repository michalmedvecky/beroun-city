import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { loadDotEnv, readConfig } from './config.js';

loadDotEnv();
const config = readConfig();
const app = createApp(config);

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`Server běží na http://localhost:${info.port}`);
  if (!config.webDistDir) {
    console.log(
      'Sestavený klient nenalezen, server obsluhuje jen /api. Při vývoji použij pnpm dev.',
    );
  }
});

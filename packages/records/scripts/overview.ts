import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderOverview } from '../src/overview.js';

const target = fileURLToPath(new URL('../TYPES.md', import.meta.url));
writeFileSync(target, renderOverview());
console.log(`Zapsáno: ${target}`);

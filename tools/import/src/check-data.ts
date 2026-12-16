/**
 * pnpm check:data: fails when imported content got into git.
 *
 * 1. Nothing under data/ may be tracked.
 * 2. Every tracked file must stay free of the marker that the importer writes
 *    into everything it saves (except the importer's own source and tests).
 * 3. data/ must be in .gitignore.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { repoRoot } from '@beroun/server/tooling';
import { SENTINEL } from './types.js';

export function findProblems(
  tracked: string[],
  read: (file: string) => string,
  gitignore: string,
): string[] {
  const problems: string[] = [];
  for (const file of tracked) {
    if (file.startsWith('data/')) problems.push(`Soubor ${file} je v gitu, ale data/ tam nepatří.`);
  }
  if (!/^\/?data\/?$/m.test(gitignore)) problems.push('V .gitignore chybí řádek data/.');
  const own = /^(tools\/import\/src\/|tools\/import\/README\.md$|zadani\/|docs\/)/;
  for (const file of tracked) {
    if (own.test(file) || !/\.(json|jsonl|txt|csv|ts|tsx|js|md|html|xml)$/.test(file)) continue;
    let text: string;
    try {
      text = read(file);
    } catch {
      continue;
    }
    if (text.includes(SENTINEL)) problems.push(`Soubor ${file} nese značku převzatého obsahu.`);
  }
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: repoRoot, encoding: 'utf8' })
    .split('\0')
    .filter(Boolean);
  const problems = findProblems(
    tracked,
    (file) => readFileSync(resolve(repoRoot, file), 'utf8'),
    readFileSync(resolve(repoRoot, '.gitignore'), 'utf8'),
  );
  if (problems.length) {
    console.error(`Převzatý obsah v gitu:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    process.exit(1);
  }
  console.log(`Kontrola převzatého obsahu v gitu prošla (${tracked.length} souborů).`);
}

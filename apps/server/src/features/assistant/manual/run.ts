/**
 * Runs the manual question set against the REAL OpenAI API and the real
 * database (DATA_DIR). Costs money: it prints the spend at the end and keeps
 * it within ASSISTANT_DAILY_BUDGET_USD like the demo does.
 *
 *   OPENAI_API_KEY=… pnpm --filter @beroun/server assistant:manual
 *
 * Writes the result to $DATA_DIR/assistant-manual-<time>.json (not in git).
 * Exit code 0 when at least 20 inside questions are right and sourced and all
 * 5 outside ones admit not knowing.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadDotEnv, readRecordsConfig } from '../../../config.js';
import { openRecordService } from '../../../records/index.js';
import { createOpenAiClient } from '../ai.js';
import { Budget } from '../budget.js';
import { readAiConfig } from '../config.js';
import { fold } from '../czech.js';
import { AssistantEngine, type AnswerResult } from '../engine.js';
import { sourceIndex } from '../index.js';
import { MANUAL_QUESTIONS } from './questions.js';

loadDotEnv();
const config = { ...readAiConfig(), questionsPerIdentity: 1000 };
const client = createOpenAiClient(config);
if (!client) {
  console.error('Chybí OPENAI_API_KEY. Sada otázek se pouští jen proti skutečnému API.');
  process.exit(2);
}
const recordsConfig = readRecordsConfig();
const records = await openRecordService(recordsConfig);
const budget = new Budget(records.db, config, records.now);
const index = sourceIndex(records, recordsConfig.dataDir, 'beroun');
const engine = new AssistantEngine(config, index, budget, client, (m) => console.warn(m));
const before = budget.spentToday();
console.log(
  `Model ${config.model}, podkladů v indexu: ${index.size}, strop ${config.dailyBudgetUsd} USD.`,
);

interface Row {
  question: string;
  kind: string;
  needs: string;
  ok: boolean;
  mode: AnswerResult['mode'];
  reason?: string;
  text: string;
  sources: string[];
  usd: number;
}
const rows: Row[] = [];
for (const q of MANUAL_QUESTIONS) {
  const result = await engine.ask({ question: q.question, identity: 'manual-question-set' });
  const answer = fold(result.text);
  const keywords = (q.expect ?? []).every((group) => group.some((word) => answer.includes(word)));
  const ok =
    q.kind === 'inside'
      ? result.mode === 'live' && result.sources.length > 0 && keywords
      : result.mode === 'unknown' || result.mode === 'politics';
  rows.push({
    question: q.question,
    kind: q.kind,
    needs: q.needs,
    ok,
    mode: result.mode,
    reason: result.reason,
    text: result.text,
    sources: result.sources.map((s) => `${s.title} <${s.url}>`),
    usd: result.usd ?? 0,
  });
  console.log(
    `${ok ? 'OK ' : 'NE '} [${q.kind}] ${q.question}\n    ${result.mode}${result.reason ? ` (${result.reason})` : ''}: ${result.text.replace(/\n/g, ' ')}`,
  );
  for (const s of result.sources) console.log(`    [${s.n}] ${s.title} <${s.url}>`);
}
const after = budget.spentToday();
const inside = rows.filter((r) => r.kind === 'inside');
const outside = rows.filter((r) => r.kind === 'outside');
const summary = {
  model: config.model,
  at: new Date().toISOString(),
  insideOk: inside.filter((r) => r.ok).length,
  inside: inside.length,
  outsideOk: outside.filter((r) => r.ok).length,
  outside: outside.length,
  spendUsd: Number((after.usd - before.usd).toFixed(6)),
  calls: after.calls - before.calls,
  note: 'Útrata podle cen v OPENAI_PRICE_*_PER_MTOK; skutečnou útratu ověř v přehledu OpenAI.',
};
console.log('\nShrnutí:', JSON.stringify(summary, null, 2));
if (recordsConfig.dataDir) {
  const file = join(
    recordsConfig.dataDir,
    `assistant-manual-${summary.at.replace(/[:.]/g, '-')}.json`,
  );
  writeFileSync(file, JSON.stringify({ summary, rows }, null, 2));
  console.log(`Výsledek: ${file}`);
}
records.close();
process.exit(summary.insideOk >= 20 && summary.outsideOk === summary.outside ? 0 : 1);

/**
 * Medvěd, the assistant (package 12), mounted at /api/assistant.
 *
 * - `GET /status`: is AI connected, how much of today's cap is left, limits, stored questions.
 * - `POST /ask` `{ question, instance? }`: the answer as Server-Sent Events:
 *   `sent` (exactly what went to the API), `delta` (pieces of the answer,
 *   only after it has cited a source), `done` (the result with sources).
 *   `Authorization: Signed <code>` names the identity for the per-identity
 *   limit; the identity is never sent to the API.
 * - In conversations Medvěd answers only where he was invited (conversation.ts).
 *
 * The read-only MCP server for other assistants is in mcp.ts (/api/mcp).
 */
import { RecordTypes } from '@beroun/records';
import type { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import type { RecordService } from '../../records/index.js';
import { newApi } from '../identity/http.js';
import type { ServerContext } from '../registry.js';
import { installConversationResponder } from './conversation.js';
import { AssistantEngine, type AnswerEvent } from './engine.js';
import { SourceIndex } from './search.js';
import { aiServices, type AiServices } from './services.js';
import { SOURCE_TYPES, collectRecordSources, collectTransportSources } from './sources.js';

export { addressedQuestion, replyText } from './conversation.js';
export { STORED_ANSWERS, matchStored } from './stored.js';

const indexes = new WeakMap<RecordService, Map<string, SourceIndex>>();

/** The search index of public material of one instance (shared with the MCP server). */
export function sourceIndex(
  records: RecordService,
  dataDir: string | null,
  instance: string,
): SourceIndex {
  let byInstance = indexes.get(records);
  if (!byInstance) {
    const map = new Map<string, SourceIndex>();
    byInstance = map;
    indexes.set(records, map);
    const followed = new Set<string>(SOURCE_TYPES);
    records.onRecord((item) => {
      if (followed.has(item.record.$type) || item.record.$type === RecordTypes.retraction.type) {
        for (const index of map.values()) index.invalidate();
      }
    });
  }
  let index = byInstance.get(instance);
  if (!index) {
    index = new SourceIndex(
      () => [
        ...collectRecordSources(records, instance),
        ...(instance === 'beroun' ? collectTransportSources(dataDir) : []),
      ],
      records.now,
    );
    byInstance.set(instance, index);
  }
  return index;
}

export interface AssistantOptions {
  services?: AiServices;
}

export function assistantRoutes(ctx: ServerContext, options: AssistantOptions = {}): Hono {
  const records = ctx.records;
  const services = options.services ?? aiServices(records);
  const dataDir = ctx.config.records.dataDir;
  const engines = new Map<string, AssistantEngine>();
  const engineFor = (instance: string) => {
    let engine = engines.get(instance);
    if (!engine) {
      engine = new AssistantEngine(
        services.config,
        sourceIndex(records, dataDir, instance),
        services.budget,
        services.client,
      );
      engines.set(instance, engine);
    }
    return engine;
  };
  const known = new Set(records.instances().map((i) => i.id));
  const instanceOf = (value: unknown) =>
    typeof value === 'string' && known.has(value) ? value : 'beroun';

  // In conversations: the engine of the conversation's instance.
  for (const instance of known)
    installConversationResponder(records, engineFor(instance), instance);

  const api = newApi();

  api.get('/status', (c) => {
    const engine = engineFor(instanceOf(c.req.query('instance')));
    return c.json({
      live: engine.live,
      model: engine.live ? services.config.model : null,
      budgetShare: engine.live ? services.budget.remainingShare() : 0,
      limits: {
        maxQuestionChars: services.config.maxQuestionChars,
        questionsPerIdentity: services.config.questionsPerIdentity,
      },
      stored: engine.suggestions(),
    });
  });

  api.post('/ask', async (c) => {
    const body: unknown = await c.req.json().catch(() => null);
    const question =
      body &&
      typeof body === 'object' &&
      typeof (body as { question?: unknown }).question === 'string'
        ? (body as { question: string }).question
        : '';
    const instance = instanceOf(
      body && typeof body === 'object' ? (body as { instance?: unknown }).instance : undefined,
    );
    let identity = 'unsigned';
    const header = c.req.header('authorization');
    if (header?.startsWith('Signed ')) {
      try {
        identity = (await records.viewerFromCode(header.slice('Signed '.length))).identity;
      } catch {
        identity = 'unsigned';
      }
    }
    const engine = engineFor(instance);
    return streamSSE(c, async (stream) => {
      const events: AnswerEvent[] = [];
      let notify: (() => void) | null = null;
      let finished = false;
      const run = engine
        .ask({ question, identity }, (event) => {
          events.push(event);
          notify?.();
        })
        .catch(() => undefined)
        .finally(() => {
          finished = true;
          notify?.();
        });
      while (!finished || events.length) {
        const event = events.shift();
        if (event) {
          await stream.writeSSE({ event: event.type, data: JSON.stringify(event) });
          continue;
        }
        await new Promise<void>((resolve) => {
          notify = resolve;
        });
        notify = null;
      }
      await run;
    });
  });

  return api;
}

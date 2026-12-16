/**
 * The AI moderator (package 12), mounted at /api/moderator.
 *
 * An agent with its own key (`moderator`, package 02). It reads new public
 * posts and stories and issues a signed `label` for each: ok, insult, threat,
 * nudity, spam, political, notForKids or hide. It never changes or deletes the
 * content. Encrypted and private records are not read at all.
 *
 * Queue: every new public post or story goes into `moderator_queue` (SQLite)
 * first. When the API fails, the post stays visible and waits; it is retried
 * with a growing pause. Without a key the word list of the former stand-in
 * decides, unless `FEED_MODERATION_STUB=false`; then posts wait for the API.
 *
 * Appeals: the author writes an `appeal`; a person with the moderator role (a
 * member of the town office or a department, the rule of package 02) answers
 * with another `label` for the institution: the same value confirms, a label
 * with `negates` cancels.
 */
import { agentDid, RecordError, RecordTypes, type BodyOf, type RecordItem } from '@beroun/records';
import { Hono } from 'hono';
import type { RecordService } from '../../records/index.js';
import { aiServices } from '../assistant/services.js';
import type { ServerContext } from '../registry.js';
import {
  PLATFORM_RULES,
  RULES_VERSION,
  noClassifier,
  openAiClassifier,
  wordListClassifier,
  type Classifier,
} from './classify.js';

export { PLATFORM_RULES, RULES_VERSION } from './classify.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS moderator_queue (
  hash TEXT PRIMARY KEY,
  instance TEXT NOT NULL,
  enqueued_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  next_at INTEGER NOT NULL,
  last_error TEXT
);`;

const MODERATED = new Set<string>([RecordTypes.post.type, RecordTypes.story.type]);
export const MODERATOR_DID = agentDid('moderator');

export interface ModeratorOptions {
  classifier?: Classifier;
  /** Pause between rounds of the queue, ms. */
  intervalMs?: number;
  /** Start the timer. Tests drive `runOnce` by hand. */
  timer?: boolean;
}

interface QueueRow {
  hash: string;
  instance: string;
  enqueued_at: number;
  attempts: number;
  next_at: number;
  last_error: string | null;
}

export function chooseClassifier(
  records: RecordService,
  env: NodeJS.ProcessEnv = process.env,
): Classifier {
  const { client, config, budget } = aiServices(records, env);
  if (client) return openAiClassifier(client, config, budget);
  if (env.FEED_MODERATION_STUB !== 'false') return wordListClassifier();
  return noClassifier();
}

function textOf(item: RecordItem): string {
  const body = item.record.body as { text?: string; tags?: string[]; context?: string };
  return [body.text, body.context, body.tags?.map((t) => `#${t}`).join(' ')]
    .filter(Boolean)
    .join('\n');
}

export class Moderator {
  private running = false;
  private again = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  lastError: string | null = null;

  constructor(
    readonly records: RecordService,
    readonly classifier: Classifier,
  ) {
    records.db.db.exec(SCHEMA);
  }

  enqueue(item: RecordItem): void {
    const now = this.records.now();
    this.records.db.run(
      `INSERT OR IGNORE INTO moderator_queue (hash, instance, enqueued_at, next_at) VALUES (:hash, :instance, :now, :now)`,
      { hash: item.hash, instance: item.record.instance, now },
    );
  }

  waiting(): { count: number; oldest: string | null; lastError: string | null } {
    const row = this.records.db.get<{ count: number; oldest: number | null }>(
      'SELECT COUNT(*) AS count, MIN(enqueued_at) AS oldest FROM moderator_queue',
    );
    return {
      count: row?.count ?? 0,
      oldest: row?.oldest ? new Date(row.oldest).toISOString() : null,
      lastError: this.lastError,
    };
  }

  /** One round over the due part of the queue. Returns how many labels were issued. */
  async runOnce(): Promise<number> {
    if (this.running) {
      this.again = true;
      return 0;
    }
    this.running = true;
    this.again = false;
    let issued = 0;
    try {
      const due = this.records.db.all<QueueRow>(
        'SELECT * FROM moderator_queue WHERE next_at <= :now ORDER BY enqueued_at LIMIT 20',
        { now: this.records.now() },
      );
      for (const row of due) {
        const item = this.records.get(row.hash, null);
        if (!item || !('record' in item) || item.record.visibility !== 'public') {
          this.remove(row.hash);
          continue;
        }
        const outcome = await this.classifier.classify(textOf(item));
        if (outcome.kind === 'wait') continue;
        if (outcome.kind === 'retry') {
          this.lastError = outcome.error;
          const pause = Math.min(5 * 60_000, 5_000 * 2 ** row.attempts);
          this.records.db.run(
            'UPDATE moderator_queue SET attempts = attempts + 1, next_at = :next, last_error = :error WHERE hash = :hash',
            {
              hash: row.hash,
              next: this.records.now() + pause,
              error: outcome.error.slice(0, 300),
            },
          );
          continue;
        }
        this.lastError = null;
        await this.records.signAs(
          { agent: 'moderator' },
          'label',
          {
            subject: row.hash,
            value: outcome.decision.value,
            reason: outcome.decision.reason.slice(0, 500),
            model: outcome.decision.model.slice(0, 100),
          },
          { instance: row.instance },
        );
        this.remove(row.hash);
        issued += 1;
      }
    } finally {
      this.running = false;
    }
    if (this.again) issued += await this.runOnce();
    return issued;
  }

  private remove(hash: string): void {
    this.records.db.run('DELETE FROM moderator_queue WHERE hash = :hash', { hash });
  }

  install(options: { intervalMs?: number; timer?: boolean } = {}): void {
    const kick = () => {
      void this.runOnce().catch((error: unknown) =>
        console.error('Moderátor: chyba fronty:', error instanceof Error ? error.message : error),
      );
    };
    this.records.onRecord((item) => {
      if (!MODERATED.has(item.record.$type)) return;
      // Encrypted posts (children's, when encryption comes) and private ones are not read.
      if (item.record.visibility !== 'public') return;
      this.enqueue(item);
      if (options.timer !== false) setTimeout(kick, 0);
    });
    if (options.timer !== false) {
      this.timer = setInterval(kick, options.intervalMs ?? 5_000);
      this.timer.unref?.();
    }
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
  }
}

/** A person's label must be written for an office or department (package 02) and cancel only a label of the same record. */
export function installLabelHook(records: RecordService): void {
  records.addIngestHook(RecordTypes.label.type, ({ record }) => {
    const body = record.body as BodyOf<'label'>;
    if (!body.negates) return;
    const row = records.row(body.negates);
    if (!row || row.type !== RecordTypes.label.type) {
      throw new RecordError('forbidden', 'Rušený štítek neexistuje.');
    }
    const negated = JSON.parse(row.json as string) as { body: BodyOf<'label'> };
    if (negated.body.subject !== body.subject) {
      throw new RecordError('forbidden', 'Štítek může zrušit jen štítek téhož příspěvku.');
    }
  });
}

export interface AppealView {
  appeal: { hash: string; text: string; createdAt: string; author: string };
  label: {
    hash: string;
    value: string;
    reason: string | null;
    model: string | null;
    byAgent: boolean;
  };
  subject: { hash: string; type: string; text: string; author: string } | null;
  decision: {
    hash: string;
    value: string;
    reason: string | null;
    cancels: boolean;
    createdAt: string;
  } | null;
}

/** Appeals of an instance with their label, the post and the decision of a person, newest first. */
export function appealsOf(records: RecordService, instance: string): AppealView[] {
  const appeals = records.query(
    { types: [RecordTypes.appeal.type], instances: [instance], limit: 200 },
    null,
  ).items;
  const out: AppealView[] = [];
  for (const appeal of appeals) {
    const body = appeal.record.body as BodyOf<'appeal'>;
    const label = records.get(body.label, null);
    if (!label || !('record' in label)) continue;
    const labelBody = label.record.body as BodyOf<'label'>;
    const subject = records.get(labelBody.subject, null);
    const later = records
      .query({ types: [RecordTypes.label.type], subject: labelBody.subject, limit: 200 }, null)
      .items.filter(
        (l) =>
          l.record.author !== MODERATOR_DID &&
          l.hash !== label.hash &&
          l.record.createdAt >= appeal.record.createdAt,
      )
      .sort((a, b) => a.record.createdAt.localeCompare(b.record.createdAt));
    const decision = later[0];
    const decisionBody = decision?.record.body as BodyOf<'label'> | undefined;
    out.push({
      appeal: {
        hash: appeal.hash,
        text: body.text,
        createdAt: appeal.record.createdAt,
        author: appeal.record.author,
      },
      label: {
        hash: label.hash,
        value: labelBody.value,
        reason: labelBody.reason ?? null,
        model: labelBody.model ?? null,
        byAgent: label.record.author === MODERATOR_DID,
      },
      subject:
        subject && 'record' in subject
          ? {
              hash: subject.hash,
              type: subject.record.$type,
              text: (subject.record.body as { text?: string }).text ?? '',
              author: subject.record.author,
            }
          : null,
      decision:
        decision && decisionBody
          ? {
              hash: decision.hash,
              value: decisionBody.value,
              reason: decisionBody.reason ?? null,
              cancels: decisionBody.negates === label.hash,
              createdAt: decision.record.createdAt,
            }
          : null,
    });
  }
  return out;
}

export function moderatorRoutes(ctx: ServerContext, options: ModeratorOptions = {}): Hono {
  const records = ctx.records;
  const classifier = options.classifier ?? chooseClassifier(records);
  const moderator = new Moderator(records, classifier);
  moderator.install({ intervalMs: options.intervalMs, timer: options.timer });
  installLabelHook(records);
  const { config } = aiServices(records);

  const api = new Hono();
  /** Public rules, their version and the model: "štítky, pravidla i verze modelu jsou veřejné". */
  api.get('/rules', (c) =>
    c.json({
      version: RULES_VERSION,
      rules: PLATFORM_RULES,
      mode: classifier.mode,
      model:
        classifier.mode === 'openai'
          ? `${config.moderationModel} + ${config.model}`
          : classifier.mode === 'wordList'
            ? 'seznam-slov-zastupka'
            : null,
      agent: MODERATOR_DID,
    }),
  );
  api.get('/status', (c) => c.json({ mode: classifier.mode, queue: moderator.waiting() }));
  api.get('/appeals', (c) =>
    c.json({ appeals: appealsOf(records, c.req.query('instance') ?? 'beroun') }),
  );
  return api;
}

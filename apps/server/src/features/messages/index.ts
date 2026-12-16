/**
 * Server part of package 07, messages. Mounted at /api/messages.
 *
 * Messages are ordinary records (`city.beroun.message.envelope`): the record
 * service already hides them from everybody but the author, the audience and
 * the members of an institution the message is written for. This feature adds
 * the check "only participants write into a conversation" and the setting of
 * how long messages live (so the demo can show the deletion quickly).
 */
import { agentDid, RecordError, RecordTypes, type BodyOf } from '@beroun/records';
import type { Hono } from 'hono';
import type { RecordRow } from '../../records/db.js';
import type { RecordService } from '../../records/index.js';
import type { ServerContext } from '../registry.js';
import { newApi } from '../identity/http.js';

const MONTH_SECONDS = 30 * 24 * 3600;

export interface MessagesConfig {
  /** How long a message lives. At most 30 days (the schema); shorter to show deletion in the demo. */
  expirySeconds: number;
}

export function readMessagesConfig(env: NodeJS.ProcessEnv = process.env): MessagesConfig {
  const raw = env.MESSAGES_EXPIRY_SECONDS;
  const value = raw ? Number(raw) : MONTH_SECONDS;
  if (!Number.isFinite(value) || value < 1) {
    throw new Error(`Neplatná hodnota MESSAGES_EXPIRY_SECONDS: ${raw}`);
  }
  return { expirySeconds: Math.min(value, MONTH_SECONDS) };
}

/** The root of a conversation: its first message, or the case record for `case:<hash>`. */
export function conversationRoot(records: RecordService, conversation: string): RecordRow | null {
  if (conversation.startsWith('case:')) {
    return (
      records.db.get<RecordRow>(
        "SELECT * FROM records WHERE hash = :hash AND type = :type AND status = 'active' AND json IS NOT NULL",
        { hash: conversation.slice('case:'.length), type: RecordTypes.case.type },
      ) ?? null
    );
  }
  return (
    records.db.get<RecordRow>(
      `SELECT * FROM records WHERE type = :type AND subject = :conversation
         AND status = 'active' AND json IS NOT NULL ORDER BY seq LIMIT 1`,
      { type: RecordTypes.messageEnvelope.type, conversation },
    ) ?? null
  );
}

/**
 * Was Medvěd (agent `assistant`) invited into the conversation? Read with his
 * own reader rights: only messages that name him in `audience` count (package 12).
 */
export function assistantInvited(records: RecordService, conversation: string): boolean {
  const viewer = { identity: agentDid('assistant'), institutions: [] };
  const { items } = records.query(
    { types: [RecordTypes.messageEnvelope.type], subject: conversation, limit: 200 },
    viewer,
  );
  return items.some((item) => {
    const body = item.record.body as BodyOf<'messageEnvelope'>;
    return body.encoding === 'plain' && /"kind":"medved-invited"/.test(body.payload);
  });
}

export function installMessageHooks(records: RecordService): void {
  records.addIngestHook(RecordTypes.messageEnvelope.type, ({ record }) => {
    const body = record.body as BodyOf<'messageEnvelope'>;
    if (!record.audience?.length) {
      throw new RecordError(
        'forbidden',
        'Zpráva musí mít adresáta, jinak by ji nikdo nepřečetl.',
        [],
        403,
      );
    }
    if (record.author === agentDid('assistant')) {
      if (!assistantInvited(records, body.conversation)) {
        throw new RecordError(
          'forbidden',
          'Medvěd smí psát jen do konverzace, kam ho někdo pozval.',
        );
      }
      return;
    }
    const root = conversationRoot(records, body.conversation);
    if (body.conversation.startsWith('case:') && !root) {
      throw new RecordError('forbidden', 'Tenhle případ neexistuje nebo nemá platný začátek.');
    }
    if (!root) return; // The first message opens the conversation.
    const viewer = {
      identity: record.author,
      institutions: records.memberships(record.author).map((m) => m.institution),
    };
    if (!records.canSee(records.audienceOf(root), viewer)) {
      throw new RecordError('forbidden', 'Do téhle konverzace nepatříš, nemůžeš do ní psát.');
    }
  });
}

export function messagesRoutes(ctx: ServerContext, config = readMessagesConfig()): Hono {
  installMessageHooks(ctx.records);
  const api = newApi();
  /** Settings the client needs: how long messages live and whether they are encrypted (not in the demo). */
  api.get('/config', (c) =>
    c.json({ expirySeconds: config.expirySeconds, encryption: 'none' as const }),
  );
  return api;
}

/**
 * Medvěd in a private conversation or a case, only as a visible invited member
 * (the place prepared by package 07, see apps/web/src/features/messages/README.md).
 *
 * - A message reaches Medvěd only when its `audience` names the agent. Other
 *   private messages are not read at all: the listener returns before looking
 *   at the body.
 * - The conversation is read with Medvěd's own reader rights (the same check
 *   as for people), and Medvěd answers only when it holds the system message
 *   "medved-invited".
 * - He answers messages that address him ("Medvěde, …", "@medvěd", "🐻 …").
 *   Only the text of that one message goes to the API, never names or the
 *   rest of the conversation.
 */
import { agentDid, RecordTypes, type BodyOf, type RecordItem } from '@beroun/records';
import type { RecordService } from '../../records/index.js';
import type { RecordAudience } from '../../records/service.js';
import { readMessagesConfig } from '../messages/index.js';
import type { AnswerResult, AssistantEngine } from './engine.js';

export const ASSISTANT_DID = agentDid('assistant');

interface Payload {
  v?: number;
  t?: string;
  kind?: string;
  text?: string;
}

function decode(raw: string): Payload | null {
  try {
    const parsed = JSON.parse(raw) as Payload;
    return parsed && typeof parsed === 'object' && parsed.v === 1 ? parsed : null;
  } catch {
    return { v: 1, t: 'text', text: raw };
  }
}

const ADDRESS = /^\s*(?:🐻|@?medv[eě]d[eě]?\b)[\s,:!?-]*/iu;

/** The question when the text addresses Medvěd, else null. */
export function addressedQuestion(text: string): string | null {
  if (ADDRESS.test(text)) return text.replace(ADDRESS, '').trim() || null;
  if (/@medv[eě]d/iu.test(text)) return text.replace(/@medv[eě]d[eě]?/giu, '').trim() || null;
  return null;
}

/** Text of Medvěd's reply in a conversation: the answer and its sources. */
export function replyText(result: AnswerResult): string {
  const lines = [result.mode === 'stored' ? `${result.text}\n(Připravená odpověď.)` : result.text];
  if (result.sources.length) {
    lines.push('', 'Zdroje:');
    for (const s of result.sources) lines.push(`[${s.n}] ${s.title}: ${s.url}`);
  }
  if (result.mode === 'unknown' && result.handoff) {
    lines.push('', 'Zeptej se radnice: /app/urad/zeptej-se');
  }
  return lines.join('\n');
}

export function conversationOf(records: RecordService, conversation: string): RecordItem[] {
  const viewer = { identity: ASSISTANT_DID, institutions: [] };
  const items: RecordItem[] = [];
  let cursor: number | undefined;
  for (let i = 0; i < 20; i += 1) {
    const page = records.query(
      {
        types: [RecordTypes.messageEnvelope.type],
        subject: conversation,
        limit: 200,
        cursor,
        order: 'oldest',
      },
      viewer,
    );
    items.push(...page.items);
    if (!page.cursor) break;
    cursor = Number(page.cursor);
  }
  return items;
}

export function isInvited(items: readonly RecordItem[]): boolean {
  return items.some((item) => {
    const body = item.record.body as BodyOf<'messageEnvelope'>;
    if (body.encoding !== 'plain') return false;
    const payload = decode(body.payload);
    return payload?.t === 'system' && payload.kind === 'medved-invited';
  });
}

export function installConversationResponder(
  records: RecordService,
  engine: AssistantEngine,
  instance: string,
  onReply: (info: { conversation: string; result: AnswerResult }) => void = () => {},
): void {
  const expirySeconds = readMessagesConfig().expirySeconds;
  const handle = async (item: RecordItem) => {
    const body = item.record.body as BodyOf<'messageEnvelope'>;
    const payload = decode(body.payload);
    if (!payload || payload.t !== 'text' || typeof payload.text !== 'string') return;
    const question = addressedQuestion(payload.text);
    if (!question) return;
    const items = conversationOf(records, body.conversation);
    if (!isInvited(items)) return;
    const participants = new Set<string>();
    for (const message of items) {
      participants.add(message.record.author);
      for (const member of message.record.audience ?? []) participants.add(member);
    }
    participants.delete(ASSISTANT_DID);
    const result = await engine.ask({ question, identity: item.record.author });
    await records.signAs(
      { agent: 'assistant' },
      'messageEnvelope',
      {
        conversation: body.conversation,
        encoding: 'plain',
        payload: JSON.stringify({ v: 1, t: 'text', text: replyText(result).slice(0, 4000) }),
      },
      {
        instance: item.record.instance,
        visibility: 'private',
        audience: [...participants],
        expiresAt: new Date(records.now() + expirySeconds * 1000).toISOString(),
      },
    );
    onReply({ conversation: body.conversation, result });
  };

  records.onRecord((item, audience: RecordAudience) => {
    if (item.record.$type !== RecordTypes.messageEnvelope.type) return;
    if (item.record.author === ASSISTANT_DID || item.record.instance !== instance) return;
    // Not invited: Medvěd does not look at the message at all.
    if (!audience.members.includes(ASSISTANT_DID)) return;
    void handle(item).catch((error: unknown) =>
      console.error(
        'Medvěd v konverzaci neodpověděl:',
        error instanceof Error ? error.message : error,
      ),
    );
  });
}

/**
 * Talking to Medvěd on the server (/api/assistant). The answer comes as
 * Server-Sent Events over a POST, read with fetch: `sent`, `delta`, `done`.
 * The signed session code tells the server who asks, for the per-identity
 * limit only; it never goes to the AI.
 */
import { createSignedCode } from '@beroun/records';
import { identityStore } from '../../identity/store';

export type AnswerMode = 'live' | 'stored' | 'unknown' | 'politics' | 'invalid';

export interface AnswerSource {
  n: number;
  title: string;
  url: string;
  sourceName: string;
}

export interface SentPayload {
  model: string;
  instructions: string;
  input: string;
  maxOutputTokens: number;
}

export interface AnswerResult {
  mode: AnswerMode;
  reason?: string;
  text: string;
  sources: AnswerSource[];
  related: AnswerSource[];
  storedId?: string;
  suggestions: { id: string; question: string }[];
  handoff: { title: string; text: string } | null;
  sent: SentPayload | null;
  model?: string;
  usd?: number;
}

export interface AssistantStatus {
  live: boolean;
  model: string | null;
  budgetShare: number;
  limits: { maxQuestionChars: number; questionsPerIdentity: number };
  stored: { id: string; question: string }[];
}

export type AskEvent =
  | { type: 'sent'; sent: SentPayload }
  | { type: 'delta'; text: string }
  | { type: 'done'; result: AnswerResult };

export async function fetchStatus(instance: string): Promise<AssistantStatus> {
  const res = await fetch(`/api/assistant/status?instance=${encodeURIComponent(instance)}`, {
    credentials: 'same-origin',
  });
  if (!res.ok) throw new Error(`Medvěd teď neodpovídá (${res.status}).`);
  return (await res.json()) as AssistantStatus;
}

async function authHeader(): Promise<Record<string, string>> {
  try {
    const who = await identityStore.current();
    if (!who) return {};
    const code = await createSignedCode('session', { identity: who.identity }, who.signer, {
      ttlSeconds: 300,
    });
    return { Authorization: `Signed ${code}` };
  } catch {
    return {};
  }
}

/** Splits a Server-Sent Events text stream into events. Exported for tests. */
export function parseSse(buffer: string): { events: AskEvent[]; rest: string } {
  const blocks = buffer.split('\n\n');
  const rest = blocks.pop() ?? '';
  const events: AskEvent[] = [];
  for (const block of blocks) {
    const data = block
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart())
      .join('\n');
    if (!data) continue;
    try {
      events.push(JSON.parse(data) as AskEvent);
    } catch {
      // A broken event is skipped.
    }
  }
  return { events, rest };
}

/** Asks Medvěd; `onEvent` gets the pieces as they come. Resolves with the final result. */
export async function ask(
  question: string,
  instance: string,
  onEvent: (event: AskEvent) => void,
  signal?: AbortSignal,
): Promise<AnswerResult> {
  const res = await fetch('/api/assistant/ask', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
    body: JSON.stringify({ question, instance }),
    signal,
  });
  if (!res.ok || !res.body) throw new Error(`Medvěd teď neodpovídá (${res.status}).`);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  let result: AnswerResult | null = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value.replace(/\r\n/g, '\n');
    const parsed = parseSse(buffer);
    buffer = parsed.rest;
    for (const event of parsed.events) {
      onEvent(event);
      if (event.type === 'done') result = event.result;
    }
  }
  if (!result) throw new Error('Odpověď se cestou ztratila. Zkus to znovu.');
  return result;
}

/** Link target other surfaces use for "Zeptej se Medvěda". */
export function medvedHref(question?: string): string {
  return question ? `/app/medved?q=${encodeURIComponent(question)}` : '/app/medved';
}

/** "Zeptej se radnice" with the question filled in (package 07 reads `dotaz`). */
export function townHallHref(handoff: { title: string; text: string }): string {
  const params = new URLSearchParams({ dotaz: handoff.title, text: handoff.text });
  return `/app/urad/zeptej-se?${params.toString()}`;
}

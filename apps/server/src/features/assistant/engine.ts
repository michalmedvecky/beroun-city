/**
 * One question, one answer. The order is fixed:
 *
 * 1. check the length of the question,
 * 2. find public material (search.ts); nothing found means "nevím" without calling the API,
 * 3. per-identity limit and daily cap (budget.ts); over them no API call is made,
 * 4. ask the model with the question and the excerpts only (prompt.ts),
 * 5. keep the answer only when it cites a source; otherwise "nevím".
 *
 * Without a key, over a limit and when the API fails, a stored answer is used
 * when one fits, and the result says so.
 */
import { AiError, type AiClient } from './ai.js';
import { estimateTokens, type Budget } from './budget.js';
import type { AiConfig } from './config.js';
import {
  INSTRUCTIONS,
  POLITICS_MARK,
  UNKNOWN_MARK,
  buildInput,
  citedSources,
  isMark,
} from './prompt.js';
import type { SearchHit, SourceIndex } from './search.js';
import { STORED_ANSWERS, matchStored } from './stored.js';

export type AnswerMode = 'live' | 'stored' | 'unknown' | 'politics' | 'invalid';

export type AnswerReason =
  | 'no_key'
  | 'budget'
  | 'identity_limit'
  | 'api_error'
  | 'no_sources'
  | 'model_unknown'
  | 'no_citation'
  | 'too_long'
  | 'empty';

export interface AnswerSource {
  n: number;
  title: string;
  url: string;
  sourceName: string;
}

/** Exactly what went to the API, for the x-ray. Null when nothing was sent. */
export interface SentPayload {
  model: string;
  instructions: string;
  input: string;
  maxOutputTokens: number;
}

export interface AnswerResult {
  mode: AnswerMode;
  reason?: AnswerReason;
  text: string;
  sources: AnswerSource[];
  /** Material that was found but not used (no AI available), for "podívej se sám". */
  related: AnswerSource[];
  storedId?: string;
  /** Stored questions to offer (after a limit, without a key). */
  suggestions: { id: string; question: string }[];
  /** Pre-filled public question for "Zeptej se radnice". */
  handoff: { title: string; text: string } | null;
  sent: SentPayload | null;
  model?: string;
  usd?: number;
}

export type AnswerEvent =
  | { type: 'sent'; sent: SentPayload }
  | { type: 'delta'; text: string }
  | { type: 'done'; result: AnswerResult };

export interface AskInput {
  question: string;
  /** Identity for the per-identity limit only. Never sent to the API. */
  identity: string;
}

const TEXTS = {
  empty: 'Na co se chceš zeptat? Napiš otázku.',
  tooLong: (max: number) => `Otázka je moc dlouhá. Zkus ji zkrátit na ${max} znaků.`,
  unknown:
    'Tohle nevím. V podkladech, ze kterých smím odpovídat, jsem nic spolehlivého nenašel. Zeptej se radnice, odpoví člověk.',
  noCitation:
    'Odpověď se mi nepovedlo podložit zdrojem, tak ti ji radši nedám. Zeptej se radnice, odpoví člověk.',
  politics:
    'K politice, stranám a volbám se nevyjadřuju. Najdi si názory kandidátů u nich, nebo se zeptej radnice na fakta.',
  noKey:
    'Teď nejsem spojený s umělou inteligencí, takže odpovídám jen z připravených odpovědí. Na tohle připravenou odpověď nemám.',
  budget:
    'Na dnešek mám dost, denní strop dema je vyčerpaný. Zítra zase. Zatím můžu nabídnout připravené odpovědi.',
  identityLimit:
    'Na dnešek jsi vyčerpal svoje otázky. Zítra zase. Zatím můžu nabídnout připravené odpovědi.',
  apiError:
    'Spojení s umělou inteligencí teď nefunguje. Můžu nabídnout připravené odpovědi, nebo se zeptej radnice.',
};

export class AssistantEngine {
  constructor(
    private readonly config: AiConfig,
    private readonly index: SourceIndex,
    private readonly budget: Budget,
    private readonly client: AiClient | null,
    private readonly log: (message: string) => void = (m) => console.warn(m),
  ) {}

  get live(): boolean {
    return this.client !== null;
  }

  suggestions(): { id: string; question: string }[] {
    return STORED_ANSWERS.map((a) => ({ id: a.id, question: a.question }));
  }

  private base(question: string): Omit<AnswerResult, 'mode' | 'text'> {
    const trimmed = question.trim();
    return {
      sources: [],
      related: [],
      suggestions: [],
      handoff: trimmed ? { title: trimmed.slice(0, 200), text: trimmed.slice(0, 3000) } : null,
      sent: null,
    };
  }

  private toSources(hits: readonly SearchHit[], numbers?: number[]): AnswerSource[] {
    const list = numbers ?? hits.map((_, i) => i + 1);
    return list.map((n) => {
      const hit = hits[n - 1] as SearchHit;
      return { n, title: hit.doc.title, url: hit.doc.url, sourceName: hit.doc.sourceName };
    });
  }

  /** A stored answer when one fits, or the given fallback with the list of stored questions. */
  private fallback(
    question: string,
    reason: AnswerReason,
    text: string,
    hits: readonly SearchHit[],
  ): AnswerResult {
    const stored = matchStored(question);
    if (stored) {
      return {
        ...this.base(question),
        mode: 'stored',
        reason,
        text: stored.answer.answer,
        storedId: stored.answer.id,
        sources: stored.answer.sources.map((s, i) => ({
          n: i + 1,
          title: s.title,
          url: s.url,
          sourceName: 'Připravená odpověď',
        })),
      };
    }
    return {
      ...this.base(question),
      mode: 'unknown',
      reason,
      text,
      related: this.toSources(hits.slice(0, 3)),
      suggestions: this.suggestions(),
    };
  }

  async ask(input: AskInput, emit: (event: AnswerEvent) => void = () => {}): Promise<AnswerResult> {
    const result = await this.answer(input, emit);
    emit({ type: 'done', result });
    return result;
  }

  private async answer(input: AskInput, emit: (event: AnswerEvent) => void): Promise<AnswerResult> {
    const question = input.question.trim();
    if (!question) return { ...this.base(''), mode: 'invalid', reason: 'empty', text: TEXTS.empty };
    if (question.length > this.config.maxQuestionChars) {
      return {
        ...this.base(''),
        mode: 'invalid',
        reason: 'too_long',
        text: TEXTS.tooLong(this.config.maxQuestionChars),
      };
    }

    const hits = this.index.search(question, { limit: 5 });
    if (!this.client) return this.fallback(question, 'no_key', TEXTS.noKey, hits);
    if (hits.length === 0) return this.fallback(question, 'no_sources', TEXTS.unknown, hits);
    if (!this.budget.takeQuestion(input.identity)) {
      return this.fallback(question, 'identity_limit', TEXTS.identityLimit, hits);
    }

    const sent: SentPayload = {
      model: this.config.model,
      instructions: INSTRUCTIONS,
      input: buildInput(question, hits),
      maxOutputTokens: this.config.maxOutputTokens,
    };
    const reservation = this.budget.reserve(
      estimateTokens(sent.instructions + sent.input),
      sent.maxOutputTokens,
    );
    if (!reservation) return this.fallback(question, 'budget', TEXTS.budget, hits);
    emit({ type: 'sent', sent });

    // Pieces are passed on only once the answer has cited a source: an answer
    // that never does (or says "NEVÍM") is not sent to the person at all.
    let buffer = '';
    let flowing = false;
    let response;
    try {
      response = await this.client.stream(
        {
          instructions: sent.instructions,
          input: sent.input,
          maxOutputTokens: sent.maxOutputTokens,
        },
        (delta) => {
          if (flowing) {
            emit({ type: 'delta', text: delta });
            return;
          }
          buffer += delta;
          if (citedSources(buffer, hits.length).length > 0) {
            flowing = true;
            emit({ type: 'delta', text: buffer });
          }
        },
      );
    } catch (error) {
      this.budget.release(reservation);
      this.log(
        `Medvěd: volání API selhalo (${error instanceof AiError ? error.message : 'neznámá chyba'}).`,
      );
      return { ...this.fallback(question, 'api_error', TEXTS.apiError, hits), sent };
    }
    const usd = this.budget.settle(reservation, response.usage);
    const text = response.text.trim();
    const common = { ...this.base(question), sent, model: response.model, usd };
    if (isMark(text, POLITICS_MARK)) {
      return { ...common, mode: 'politics', text: TEXTS.politics, handoff: null };
    }
    if (isMark(text, UNKNOWN_MARK) || text.toUpperCase().startsWith(UNKNOWN_MARK)) {
      return {
        ...common,
        mode: 'unknown',
        reason: 'model_unknown',
        text: TEXTS.unknown,
        related: this.toSources(hits.slice(0, 3)),
      };
    }
    const cited = citedSources(text, hits.length);
    if (cited.length === 0) {
      return {
        ...common,
        mode: 'unknown',
        reason: 'no_citation',
        text: TEXTS.noCitation,
        related: this.toSources(hits.slice(0, 3)),
      };
    }
    return {
      ...common,
      mode: 'live',
      text,
      sources: this.toSources(hits, cited),
      handoff: common.handoff,
    };
  }
}

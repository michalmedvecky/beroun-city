/**
 * Settings of Medvěd and of the moderator, from the environment only.
 * The API key is kept here and never leaves the server: it is not logged,
 * not returned by any route and not part of any record.
 */

export interface AiConfig {
  /** OpenAI API key, or null: then Medvěd uses stored answers and the moderator the word list. */
  apiKey: string | null;
  /** Base URL of the API, e.g. a proxy or (in tests) a fake. Null: the library default. */
  baseURL: string | null;
  /** Model of the Responses API for answers and for the platform rules of the moderator. */
  model: string;
  /** Model of the moderation endpoint. */
  moderationModel: string;
  /** Price in USD per million input and output tokens of `model`, for the spending cap. */
  priceInputPerMTok: number;
  priceOutputPerMTok: number;
  /** Spending cap of the whole demo per day (Prague time), USD. */
  dailyBudgetUsd: number;
  /** Questions that go to the API per identity per day. */
  questionsPerIdentity: number;
  /** Longest question in characters. */
  maxQuestionChars: number;
  /** Most output tokens of one answer. */
  maxOutputTokens: number;
  /** Timeout of one API call, ms. */
  timeoutMs: number;
}

function num(env: NodeJS.ProcessEnv, name: string, fallback: number, min = 0): number {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min) throw new Error(`Neplatná hodnota ${name}: ${raw}`);
  return value;
}

/**
 * Default model: a small one from the list of the installed `openai` package
 * (7.76.0). Prices are deliberately pessimistic defaults: the owner sets the
 * real ones from the price list of the chosen model.
 */
export const DEFAULT_MODEL = 'gpt-5.4-mini';
export const DEFAULT_MODERATION_MODEL = 'omni-moderation-latest';

export function readAiConfig(env: NodeJS.ProcessEnv = process.env): AiConfig {
  const key = env.OPENAI_API_KEY?.trim();
  return {
    apiKey: key ? key : null,
    baseURL: env.OPENAI_BASE_URL?.trim() || null,
    model: env.OPENAI_MODEL?.trim() || DEFAULT_MODEL,
    moderationModel: env.OPENAI_MODERATION_MODEL?.trim() || DEFAULT_MODERATION_MODEL,
    priceInputPerMTok: num(env, 'OPENAI_PRICE_INPUT_PER_MTOK', 2),
    priceOutputPerMTok: num(env, 'OPENAI_PRICE_OUTPUT_PER_MTOK', 8),
    dailyBudgetUsd: num(env, 'ASSISTANT_DAILY_BUDGET_USD', 1),
    questionsPerIdentity: num(env, 'ASSISTANT_QUESTIONS_PER_IDENTITY', 20),
    maxQuestionChars: num(env, 'ASSISTANT_MAX_QUESTION_CHARS', 300, 10),
    maxOutputTokens: num(env, 'ASSISTANT_MAX_OUTPUT_TOKENS', 600, 50),
    timeoutMs: num(env, 'OPENAI_TIMEOUT_MS', 30_000, 1000),
  };
}

/** Removes the key from any text before it is logged or shown. */
export function redact(text: string, config: Pick<AiConfig, 'apiKey'>): string {
  let out = text.replace(/sk-[A-Za-z0-9_-]{8,}/g, 'sk-…');
  if (config.apiKey) out = out.split(config.apiKey).join('[klíč skrytý]');
  return out;
}

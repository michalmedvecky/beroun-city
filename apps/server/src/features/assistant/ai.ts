/**
 * The only place that talks to the OpenAI API (official `openai` package,
 * Responses API and the moderation endpoint). Everything else uses the
 * `AiClient` interface, so tests run against a fake HTTP server with the same
 * wire format (`OPENAI_BASE_URL`).
 */
import OpenAI from 'openai';
import type { Usage } from './budget.js';
import { redact, type AiConfig } from './config.js';

export interface TextRequest {
  instructions: string;
  input: string;
  maxOutputTokens: number;
}

export interface TextResult {
  text: string;
  usage: Usage | null;
  model: string;
}

export interface ModerationResult {
  flagged: boolean;
  categories: Record<string, boolean>;
  scores: Record<string, number>;
  model: string;
}

export interface AiClient {
  /** Streams the answer; `onDelta` gets each piece of text as it comes. */
  stream(request: TextRequest, onDelta: (text: string) => void): Promise<TextResult>;
  /** One answer without streaming. */
  complete(request: TextRequest): Promise<TextResult>;
  /** The moderation endpoint (free of charge at OpenAI). */
  moderate(text: string): Promise<ModerationResult>;
}

/** An error of the API, with the key removed from the message. */
export class AiError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
  }
}

function usageOf(
  raw: { input_tokens?: number; output_tokens?: number } | null | undefined,
): Usage | null {
  if (!raw || typeof raw.input_tokens !== 'number' || typeof raw.output_tokens !== 'number') {
    return null;
  }
  return { inputTokens: raw.input_tokens, outputTokens: raw.output_tokens };
}

export function createOpenAiClient(
  config: AiConfig,
  env: NodeJS.ProcessEnv = process.env,
): AiClient | null {
  if (!config.apiKey) return null;
  const client = new OpenAI({
    apiKey: config.apiKey,
    ...(config.baseURL ? { baseURL: config.baseURL } : {}),
    timeout: config.timeoutMs,
    maxRetries: 1,
  });
  const effort = env.OPENAI_REASONING_EFFORT ?? 'low';

  const fail = (error: unknown): never => {
    const status =
      error && typeof error === 'object' && 'status' in error && typeof error.status === 'number'
        ? error.status
        : null;
    const name = error instanceof Error ? error.constructor.name : 'Error';
    const message = error instanceof Error ? error.message : String(error);
    throw new AiError(
      redact(`${name}${status ? ` ${status}` : ''}: ${message}`, config).slice(0, 300),
      status,
    );
  };

  const params = (request: TextRequest) => ({
    model: config.model,
    instructions: request.instructions,
    input: request.input,
    max_output_tokens: request.maxOutputTokens,
    // Nothing is kept at OpenAI for later retrieval.
    store: false,
    ...(effort ? { reasoning: { effort: effort as 'low' } } : {}),
  });

  return {
    async stream(request, onDelta) {
      try {
        const stream = await client.responses.create({ ...params(request), stream: true });
        let text = '';
        let usage: Usage | null = null;
        let model = config.model;
        for await (const event of stream) {
          if (event.type === 'response.output_text.delta') {
            text += event.delta;
            onDelta(event.delta);
          } else if (event.type === 'response.completed') {
            usage = usageOf(event.response.usage);
            model = event.response.model ?? model;
          } else if (event.type === 'response.failed') {
            throw new Error(event.response.error?.message ?? 'Odpověď se nepovedla.');
          } else if (event.type === 'error') {
            throw new Error(event.message);
          }
        }
        return { text, usage, model };
      } catch (error) {
        return fail(error);
      }
    },
    async complete(request) {
      try {
        const response = await client.responses.create(params(request));
        return {
          text: response.output_text,
          usage: usageOf(response.usage),
          model: response.model,
        };
      } catch (error) {
        return fail(error);
      }
    },
    async moderate(text) {
      try {
        const response = await client.moderations.create({
          model: config.moderationModel,
          input: text,
        });
        const result = response.results[0];
        if (!result) throw new Error('Moderace nevrátila výsledek.');
        return {
          flagged: result.flagged,
          categories: { ...(result.categories as unknown as Record<string, boolean>) },
          scores: { ...(result.category_scores as unknown as Record<string, number>) },
          model: response.model,
        };
      } catch (error) {
        return fail(error);
      }
    },
  };
}

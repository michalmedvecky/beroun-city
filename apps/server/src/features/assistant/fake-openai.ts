/**
 * A fake of the OpenAI HTTP API for tests: `/v1/responses` (with and without
 * streaming) and `/v1/moderations`, in the wire format the official `openai`
 * package reads. Tests point `OPENAI_BASE_URL` at it, so the real client code
 * (ai.ts) runs. It records every request. Nothing here talks to OpenAI.
 */
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface FakeRequest {
  path: string;
  headers: IncomingMessage['headers'];
  body: Record<string, unknown>;
}

export interface FakeReply {
  text?: string;
  /** Text pieces for streaming; default: the text in pieces of 12 characters. */
  pieces?: string[];
  inputTokens?: number;
  outputTokens?: number;
  /** Fail with this HTTP status and message. */
  status?: number;
  error?: string;
}

export interface FakeModeration {
  flagged: boolean;
  categories?: Record<string, boolean>;
  status?: number;
}

export interface FakeOpenAi {
  url: string;
  requests: FakeRequest[];
  respond: (request: FakeRequest) => FakeReply;
  moderate: (input: string) => FakeModeration;
  close: () => Promise<void>;
}

const CATEGORIES = [
  'harassment',
  'harassment/threatening',
  'hate',
  'hate/threatening',
  'illicit',
  'illicit/violent',
  'self-harm',
  'self-harm/instructions',
  'self-harm/intent',
  'sexual',
  'sexual/minors',
  'violence',
  'violence/graphic',
];

function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk: Buffer) => (raw += chunk.toString('utf8')));
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}') as Record<string, unknown>);
      } catch {
        resolve({});
      }
    });
  });
}

function responseObject(model: string, text: string, input: number, output: number) {
  return {
    id: 'resp_fake',
    object: 'response',
    created_at: 1,
    status: 'completed',
    model,
    output: [
      {
        id: 'msg_fake',
        type: 'message',
        role: 'assistant',
        status: 'completed',
        content: [{ type: 'output_text', text, annotations: [] }],
      },
    ],
    output_text: text,
    usage: {
      input_tokens: input,
      input_tokens_details: { cached_tokens: 0, cache_write_tokens: 0 },
      output_tokens: output,
      output_tokens_details: { reasoning_tokens: 0 },
      total_tokens: input + output,
    },
  };
}

export async function startFakeOpenAi(): Promise<FakeOpenAi> {
  const fake: Omit<FakeOpenAi, 'url' | 'close'> = {
    requests: [],
    respond: () => ({ text: 'NEVÍM' }),
    moderate: () => ({ flagged: false }),
  };
  const server: Server = createServer((req, res) => {
    void (async () => {
      const body = await readBody(req);
      const request: FakeRequest = { path: req.url ?? '', headers: req.headers, body };
      fake.requests.push(request);
      if (req.url?.endsWith('/moderations')) {
        const result = fake.moderate(String(body.input ?? ''));
        if (result.status) {
          res.writeHead(result.status, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: { message: 'Fake outage', type: 'server_error' } }));
          return;
        }
        const categories = Object.fromEntries(CATEGORIES.map((c) => [c, !!result.categories?.[c]]));
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            id: 'modr_fake',
            model: 'omni-moderation-fake',
            results: [
              {
                flagged: result.flagged,
                categories,
                category_scores: Object.fromEntries(
                  CATEGORIES.map((c) => [c, categories[c] ? 0.9 : 0.01]),
                ),
                category_applied_input_types: Object.fromEntries(
                  CATEGORIES.map((c) => [c, ['text']]),
                ),
              },
            ],
          }),
        );
        return;
      }
      if (!req.url?.endsWith('/responses')) {
        res.writeHead(404, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'not found' } }));
        return;
      }
      const reply = fake.respond(request);
      if (reply.status) {
        res.writeHead(reply.status, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            error: { message: reply.error ?? 'Fake outage', type: 'server_error' },
          }),
        );
        return;
      }
      const text = reply.text ?? '';
      const model = String(body.model ?? 'fake');
      const input = reply.inputTokens ?? 1000;
      const output = reply.outputTokens ?? 100;
      if (body.stream) {
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        const pieces = reply.pieces ?? text.match(/[\s\S]{1,12}/g) ?? [];
        let seq = 0;
        const send = (data: Record<string, unknown>) =>
          res.write(
            `event: ${String(data.type)}\ndata: ${JSON.stringify({ ...data, sequence_number: seq++ })}\n\n`,
          );
        send({
          type: 'response.created',
          response: { ...responseObject(model, '', 0, 0), status: 'in_progress' },
        });
        for (const delta of pieces) {
          send({
            type: 'response.output_text.delta',
            item_id: 'msg_fake',
            output_index: 0,
            content_index: 0,
            delta,
            logprobs: [],
          });
        }
        send({ type: 'response.completed', response: responseObject(model, text, input, output) });
        res.end();
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(responseObject(model, text, input, output)));
    })();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const result = fake as FakeOpenAi;
  result.url = `http://127.0.0.1:${port}/v1`;
  result.close = () => new Promise<void>((resolve) => server.close(() => resolve()));
  return result;
}

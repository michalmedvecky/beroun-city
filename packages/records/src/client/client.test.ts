import { describe, expect, it } from 'vitest';
import {
  checkRecord,
  generateDeviceKey,
  identityIdForKey,
  signerFromKeyPair,
  verifySignedCode,
} from '../index.js';
import { RecordsApiError, RecordsClient } from './client.js';

async function setup(responses: Response[] = []) {
  const signer = await signerFromKeyPair(await generateDeviceKey());
  const identity = await identityIdForKey(signer.key);
  const calls: { url: string; init: RequestInit }[] = [];
  const fetch = (async (url: string, init: RequestInit = {}) => {
    calls.push({ url, init });
    return responses.shift() ?? Response.json({ items: [], cursor: null });
  }) as typeof globalThis.fetch;
  const client = new RecordsClient({
    baseUrl: 'http://demo',
    fetch,
    identity: async () => ({ identity, signer }),
  });
  return { client, calls, identity, signer };
}

describe('records client', () => {
  it('creates a signed record in one call and tells listeners', async () => {
    const { client, calls, identity } = await setup([
      Response.json({ hash: 'h', record: {} }, { status: 201 }),
    ]);
    const seen: unknown[] = [];
    client.onCreated((item) => seen.push(item));
    await client.create('note', { text: 'Ahoj' }, { instance: 'beroun' });
    const sent = JSON.parse(calls[0]?.init.body as string) as unknown;
    const { record } = await checkRecord(sent);
    expect(record.author).toBe(identity);
    expect(calls[0]?.url).toBe('http://demo/api/records');
    expect(seen).toHaveLength(1);
  });

  it('builds queries and signs reads with a short session code', async () => {
    const { client, calls, identity } = await setup();
    await client.query({
      type: ['a.b.c', 'a.b.d'],
      instance: 'beroun',
      bbox: [14, 49, 15, 50],
      limit: 10,
    });
    const url = new URL(calls[0]?.url as string);
    expect(url.searchParams.get('type')).toBe('a.b.c,a.b.d');
    expect(url.searchParams.get('bbox')).toBe('14,49,15,50');
    const auth = (calls[0]?.init.headers as Record<string, string>).Authorization as string;
    const code = await verifySignedCode<{ identity: string }>(auth.replace('Signed ', ''), {
      kind: 'session',
    });
    expect(code.data.identity).toBe(identity);
  });

  it('turns server errors into RecordsApiError with the Czech message', async () => {
    const { client } = await setup([
      Response.json(
        { error: 'forbidden', message: 'příspěvek: potřebuješ stupeň „návštěvník“', issues: [] },
        { status: 403 },
      ),
    ]);
    const error = await client
      .create('post', { text: 'x' }, { instance: 'beroun' })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RecordsApiError);
    expect(error).toMatchObject({
      status: 403,
      code: 'forbidden',
      message: 'příspěvek: potřebuješ stupeň „návštěvník“',
    });
  });
});

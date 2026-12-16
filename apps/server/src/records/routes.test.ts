import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { mkdtempSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RecordTypes, type RecordItem } from '@beroun/records';
import { describe, expect, it } from 'vitest';
import { ACCESS_COOKIE, accessToken } from '../access.js';
import { createApp } from '../app.js';
import { memoryRecordsConfig } from '../config.js';
import { DiskBlobStore, S3BlobStore, type BlobStore } from './blobs.js';
import { grantTier, testPerson, testService } from './testing.js';

const accessCode = 'test-code';
const cookie = `${ACCESS_COOKIE}=${accessToken(accessCode)}`;

async function setup() {
  const { service, clock } = await testService();
  const app = createApp(
    { accessCode, port: 0, webDistDir: null, records: memoryRecordsConfig() },
    { records: service },
  );
  const call = (path: string, init: RequestInit = {}) =>
    app.request(path, {
      ...init,
      headers: { Cookie: cookie, ...(init.headers as Record<string, string>) },
    });
  return { service, clock, app, call };
}

const json = (body: unknown) => ({
  method: 'POST',
  body: JSON.stringify(body),
  headers: { 'Content-Type': 'application/json' },
});

describe('record API', () => {
  it('needs the access code', async () => {
    const { app } = await setup();
    expect((await app.request('/api/records')).status).toBe(401);
  });

  it('accepts a record, refuses a tampered one with a readable error, and reads it back', async () => {
    const { service, call } = await setup();
    const ann = await testPerson(service);
    const record = await ann.sign('note', { text: 'Ahoj přes HTTP' });

    const created = await call('/api/records', json(record));
    expect(created.status).toBe(201);
    const item = (await created.json()) as RecordItem;
    expect(item.record).toEqual(record);

    const tampered = await call('/api/records', json({ ...record, body: { text: 'Změněno' } }));
    expect(tampered.status).toBe(400);
    expect(await tampered.json()).toMatchObject({
      error: 'invalid_signature',
      message: expect.stringContaining('Podpis'),
    });

    const invalid = await call('/api/records', json({ ...record, body: { text: '' } }));
    expect(await invalid.json()).toMatchObject({
      error: 'invalid_schema',
      issues: [{ path: 'body.text', message: 'nesmí být prázdné' }],
    });

    const notJson = await call('/api/records', { method: 'POST', body: '{nope' });
    expect(await notJson.json()).toMatchObject({ error: 'malformed' });

    const list = await call(
      `/api/records?type=${RecordTypes.note.type}&instance=beroun,kralovy-dvur`,
    );
    expect(((await list.json()) as { items: RecordItem[] }).items.map((i) => i.hash)).toEqual([
      item.hash,
    ]);

    const one = await call(`/api/records/${item.hash}`);
    expect(((await one.json()) as RecordItem).hash).toBe(item.hash);
    expect((await call(`/api/records/${'0'.repeat(64)}`)).status).toBe(404);
    expect((await call('/api/records?since=yesterday')).status).toBe(400);
  });

  it('answers 403 for a record without permission and 410 for an expired one', async () => {
    const { service, clock, call } = await setup();
    const ann = await testPerson(service);
    const post = await call('/api/records', json(await ann.sign('post', { text: 'Ahoj' })));
    expect(post.status).toBe(403);
    expect(((await post.json()) as { message: string }).message).toContain('návštěvník');

    const note = (await (
      await call('/api/records', json(await ann.sign('note', { text: 'Den' })))
    ).json()) as RecordItem;
    clock.advance(86_400_000 + 1);
    const gone = await call(`/api/records/${note.hash}`);
    expect(gone.status).toBe(410);
    expect(await gone.json()).toMatchObject({ status: 'expired' });
  });

  it('shows private records only with a signed session', async () => {
    const { service, call } = await setup();
    const ann = await testPerson(service);
    const bob = await testPerson(service);
    await grantTier(service, ann.identity, 'visitor');
    await call(
      '/api/records',
      json(
        await ann.sign(
          'messageEnvelope',
          { conversation: 'c', encoding: 'plain', payload: 'tajné?' },
          { visibility: 'private', audience: [bob.identity] },
        ),
      ),
    );
    const path = `/api/records?type=${RecordTypes.messageEnvelope.type}`;
    const anonymous = (await (await call(path)).json()) as { items: unknown[] };
    expect(anonymous.items).toHaveLength(0);
    const signed = (await (
      await call(path, { headers: { Authorization: await bob.auth() } })
    ).json()) as { items: unknown[] };
    expect(signed.items).toHaveLength(1);
    const forged = await call(path, {
      headers: { Authorization: 'Signed abc.def.did:key:z6Mkxyz' },
    });
    expect(forged.status).toBe(401);
  });

  it('streams new records over SSE with type and instance filters', async () => {
    const { service, call } = await setup();
    const ann = await testPerson(service);
    const res = await call(`/api/records/stream?type=${RecordTypes.note.type}&instance=beroun`);
    expect(res.headers.get('content-type')).toContain('text/event-stream');
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    const decoder = new TextDecoder();
    let text = '';
    const readUntil = async (needle: string) => {
      while (!text.includes(needle)) {
        const { value, done } = await reader.read();
        if (done) break;
        text += decoder.decode(value);
      }
    };
    await readUntil('event: ready');
    await call(
      '/api/records',
      json(await ann.sign('note', { text: 'Do Králova Dvora' }, { instance: 'kralovy-dvur' })),
    );
    await call('/api/records', json(await ann.sign('note', { text: 'Živě z Berouna' })));
    await readUntil('Živě z Berouna');
    await reader.cancel();
    expect(text).toContain('event: record');
    expect(text).not.toContain('Do Králova Dvora');
    const data = text.split('\n').find((line) => line.startsWith('data: {"hash"'));
    expect((JSON.parse((data as string).slice(6)) as RecordItem).instanceName).toBe('Beroun');
  });

  it('replays missed records after Last-Event-ID', async () => {
    const { service, call } = await setup();
    const ann = await testPerson(service);
    const first = (await (
      await call('/api/records', json(await ann.sign('note', { text: 'první' })))
    ).json()) as RecordItem;
    await call('/api/records', json(await ann.sign('note', { text: 'druhý' })));
    const seq = service.row(first.hash)?.seq as number;
    const res = await call(`/api/records/stream?type=${RecordTypes.note.type}`, {
      headers: { 'Last-Event-ID': String(seq) },
    });
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    let text = '';
    while (!text.includes('druhý')) text += new TextDecoder().decode((await reader.read()).value);
    await reader.cancel();
    expect(text).not.toContain('první');
  });

  it('uploads files under their hash and serves ranges', async () => {
    const { service, call } = await setup();
    const ann = await testPerson(service);
    const bytes = new Uint8Array(Array.from({ length: 100 }, (_, i) => i));
    expect(
      (
        await call('/api/files', {
          method: 'POST',
          body: bytes,
          headers: { 'Content-Type': 'video/mp4' },
        })
      ).status,
    ).toBe(401);
    const refused = await call('/api/files', {
      method: 'POST',
      body: bytes,
      headers: { 'Content-Type': 'application/x-sh', Authorization: await ann.auth() },
    });
    expect(refused.status).toBe(415);
    const res = await call('/api/files', {
      method: 'POST',
      body: bytes,
      headers: { 'Content-Type': 'video/mp4', Authorization: await ann.auth() },
    });
    expect(res.status).toBe(201);
    const info = (await res.json()) as { hash: string; size: number };
    expect(info.size).toBe(100);

    const whole = await call(`/api/files/${info.hash}`);
    expect(whole.headers.get('content-type')).toBe('video/mp4');
    expect(new Uint8Array(await whole.arrayBuffer())).toEqual(bytes);
    const part = await call(`/api/files/${info.hash}`, { headers: { Range: 'bytes=10-19' } });
    expect(part.status).toBe(206);
    expect(part.headers.get('content-range')).toBe('bytes 10-19/100');
    expect([...new Uint8Array(await part.arrayBuffer())]).toEqual([
      10, 11, 12, 13, 14, 15, 16, 17, 18, 19,
    ]);
    expect(
      (await call(`/api/files/${info.hash}`, { headers: { Range: 'bytes=500-' } })).status,
    ).toBe(416);
  });

  it('lists instances, identities, checkpoints and lexicons', async () => {
    const { service, call } = await setup();
    const ann = await testPerson(service);
    const instances = (await (await call('/api/instances')).json()) as {
      instances: { id: string; key: string }[];
      agents: unknown[];
    };
    expect(instances.instances.map((i) => i.id)).toEqual(['beroun', 'kralovy-dvur']);
    expect(instances.agents).toHaveLength(4);
    const identity = (await (await call(`/api/identities/${ann.identity}`)).json()) as {
      tiers: Record<string, { tier: string }>;
    };
    expect(identity.tiers.beroun?.tier).toBe('anonymous');
    await service.createCheckpoints();
    const checkpoints = (await (await call('/api/checkpoints?instance=beroun')).json()) as {
      checkpoints: { url: string }[];
    };
    expect(checkpoints.checkpoints).toHaveLength(1);
    expect((await call(checkpoints.checkpoints[0]?.url as string)).status).toBe(200);
    const lexicons = (await (await call('/api/lexicons')).json()) as { lexicons: { id: string }[] };
    expect(lexicons.lexicons.map((l) => l.id)).toContain('city.beroun.feed.post');
  });
});

async function exerciseBlobStore(store: BlobStore) {
  const hash = 'c'.repeat(64);
  const bytes = new TextEncoder().encode('abcdefghij');
  expect(await store.has(hash)).toBe(false);
  expect(await store.get(hash)).toBeNull();
  await store.put(hash, bytes, 'image/png');
  expect(await store.has(hash)).toBe(true);
  expect(await new Response(await store.get(hash)).text()).toBe('abcdefghij');
  expect(await new Response(await store.get(hash, { start: 2, end: 4 })).text()).toBe('cde');
  await store.delete(hash);
  expect(await store.has(hash)).toBe(false);
}

describe('blob stores', () => {
  it('disk', async () => {
    await exerciseBlobStore(new DiskBlobStore(mkdtempSync(join(tmpdir(), 'beroun-blobs-'))));
  });

  it('S3 compatible, against a tiny fake S3 server', async () => {
    const objects = new Map<string, Buffer>();
    const server = createServer((req: IncomingMessage, res: ServerResponse) => {
      const key = decodeURIComponent((req.url ?? '').split('?')[0] ?? '');
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        const object = objects.get(key);
        if (req.method === 'PUT') {
          objects.set(key, Buffer.concat(chunks));
          res.writeHead(200, { ETag: '"x"' }).end();
        } else if (req.method === 'DELETE') {
          objects.delete(key);
          res.writeHead(204).end();
        } else if (!object) {
          res
            .writeHead(404, { 'Content-Type': 'application/xml' })
            .end(
              req.method === 'HEAD'
                ? undefined
                : '<?xml version="1.0"?><Error><Code>NoSuchKey</Code><Message>missing</Message></Error>',
            );
        } else if (req.method === 'HEAD') {
          res.writeHead(200, { 'Content-Length': object.length }).end();
        } else {
          const range = /bytes=(\d+)-(\d+)/.exec(req.headers.range ?? '');
          const body = range ? object.subarray(Number(range[1]), Number(range[2]) + 1) : object;
          res.writeHead(range ? 206 : 200, { 'Content-Length': body.length }).end(body);
        }
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    try {
      const store = new S3BlobStore({
        bucket: 'demo',
        region: 'us-east-1',
        endpoint: `http://127.0.0.1:${port}`,
        accessKeyId: 'test',
        secretAccessKey: 'test',
        forcePathStyle: true,
        prefix: 'files/',
      });
      await exerciseBlobStore(store);
      expect(objects.size).toBe(0);
    } finally {
      server.close();
    }
  });
});

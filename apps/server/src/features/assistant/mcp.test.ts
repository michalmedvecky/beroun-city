import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { memoryRecordsConfig } from '../../config.js';
import { testService } from '../../records/testing.js';
import { mcpRoutes } from './mcp.js';

const CODE = 'mcp-test-code';

async function setup() {
  const { service } = await testService();
  const app = createApp(
    { accessCode: CODE, port: 0, webDistDir: null, records: memoryRecordsConfig() },
    { records: service, features: [{ id: 'mcp', path: 'mcp', routes: (ctx) => mcpRoutes(ctx) }] },
  );
  await service.signAs(
    { agent: 'connector' },
    'imported',
    {
      kind: 'page',
      title: 'Městská knihovna',
      text: 'Knihovna má otevřeno v pondělí a ve středu.',
      url: 'https://example.org/knihovna',
      source: {
        name: 'Web města (test)',
        url: 'https://example.org/',
        fetchedAt: '2026-12-01T00:00:00.000Z',
      },
    },
    { instance: 'beroun' },
  );
  await service.signAs(
    { agent: 'connector' },
    'event',
    {
      title: 'Vánoční trhy',
      startsAt: new Date(service.now() + 86_400_000).toISOString(),
      place: { name: 'Husovo náměstí' },
    },
    { instance: 'beroun' },
  );
  return { app, service };
}

async function connect(app: ReturnType<typeof createApp>, code: string) {
  const client = new Client({ name: 'test', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL('http://localhost/api/mcp'), {
    fetch: async (url, init) => app.fetch(new Request(url, init)),
    requestInit: { headers: { Authorization: `Bearer ${code}` } },
  });
  await client.connect(transport);
  return client;
}

describe('server MCP', () => {
  it('bez přístupového kódu nepustí nikoho', async () => {
    const { app } = await setup();
    const res = await app.request('/api/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    expect(res.status).toBe(401);
    await expect(connect(app, 'spatny-kod')).rejects.toThrow();
    // The bearer code opens only the MCP server, not the rest of the API.
    const other = await app.request('/api/records', {
      headers: { Authorization: `Bearer ${CODE}` },
    });
    expect(other.status).toBe(401);
  });

  it('má jen nástroje pro čtení a vrátí veřejná data se zdrojem', async () => {
    const { app } = await setup();
    const client = await connect(app, CODE);
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(
      [
        'departures',
        'find_places',
        'list_events',
        'public_questions',
        'search_city_content',
      ].sort(),
    );
    for (const tool of tools) expect(tool.annotations?.readOnlyHint).toBe(true);

    const search = await client.callTool({
      name: 'search_city_content',
      arguments: { query: 'kdy má otevřeno knihovna' },
    });
    const text = (search.content as { type: string; text: string }[])[0]?.text ?? '';
    expect(text).toContain('https://example.org/knihovna');
    expect(text).toContain('Neoficiální demo');

    const events = await client.callTool({ name: 'list_events', arguments: {} });
    expect((events.content as { text: string }[])[0]?.text).toContain('Vánoční trhy');

    const departures = await client.callTool({ name: 'departures', arguments: { stop: 'Beroun' } });
    expect((departures.content as { text: string }[])[0]?.text).toContain(
      'nejsou v tomhle demu načtené',
    );
    await client.close();
  });
});

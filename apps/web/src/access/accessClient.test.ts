import { beforeEach, describe, expect, it, vi } from 'vitest';
import { checkAccess, submitCode, takeCodeFromUrl } from './accessClient';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('access client', () => {
  beforeEach(() => localStorage.clear());

  it('takes the code out of the link and keeps the rest', () => {
    expect(takeCodeFromUrl('https://demo.example/app?kod=abc&x=1#top')).toEqual({
      code: 'abc',
      cleanUrl: '/app?x=1#top',
    });
    expect(takeCodeFromUrl('https://demo.example/displej')).toEqual({
      code: null,
      cleanUrl: '/displej',
    });
  });

  it('remembers a granted check so the shell opens offline', async () => {
    const online = vi.fn(async () => jsonResponse(200, { granted: true }));
    expect(await checkAccess(online as unknown as typeof fetch)).toBe('granted');
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(await checkAccess(offline as unknown as typeof fetch)).toBe('offline');
  });

  it('stays outside offline when never granted', async () => {
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(await checkAccess(offline as unknown as typeof fetch)).toBe('denied');
  });

  it('forgets access when the server says no', async () => {
    await checkAccess((async () =>
      jsonResponse(200, { granted: true })) as unknown as typeof fetch);
    await checkAccess((async () =>
      jsonResponse(200, { granted: false })) as unknown as typeof fetch);
    const offline = (async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    expect(await checkAccess(offline)).toBe('denied');
  });

  it('maps code submission results', async () => {
    expect(
      await submitCode('x', (async () => jsonResponse(200, {})) as unknown as typeof fetch),
    ).toBe('granted');
    expect(
      await submitCode('x', (async () => jsonResponse(401, {})) as unknown as typeof fetch),
    ).toBe('wrong');
    expect(
      await submitCode('x', (async () => jsonResponse(500, {})) as unknown as typeof fetch),
    ).toBe('unreachable');
  });
});

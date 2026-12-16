import { cleanup, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccessGate } from './AccessGate';

function respond(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('AccessGate', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('lets a link with a valid code in, once, even in strict mode', async () => {
    window.history.replaceState(null, '', '/app?kod=ok');
    let granted = false;
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        await new Promise((resolve) => setTimeout(resolve, 20));
        granted = true;
        return respond(200, { granted: true });
      }
      return respond(200, { granted });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <StrictMode>
        <AccessGate>
          <p>uvnitř</p>
        </AccessGate>
      </StrictMode>,
    );
    expect(await screen.findByText('uvnitř')).toBeTruthy();
    expect(window.location.search).toBe('');
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1);
  });

  it('shows only the entry page without a code', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => respond(200, { granted: false })),
    );
    render(
      <AccessGate>
        <p>uvnitř</p>
      </AccessGate>,
    );
    expect(await screen.findByLabelText('Přístupový kód')).toBeTruthy();
    expect(screen.queryByText('uvnitř')).toBeNull();
  });
});

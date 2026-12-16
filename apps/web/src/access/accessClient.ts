import { readStored, writeStored } from '../demo/storage';

/** Query parameter that carries the access code in the invitation link and the QR code. */
export const CODE_PARAM = 'kod';
const GRANTED_KEY = 'beroun.access';

export type AccessCheck = 'granted' | 'denied' | 'offline';

/**
 * Asks the server whether this device is inside. The server keeps the real
 * decision in an http-only cookie; the local flag only lets the cached app
 * shell open without a network connection.
 */
export async function checkAccess(fetchImpl: typeof fetch = fetch): Promise<AccessCheck> {
  try {
    const res = await fetchImpl('/api/access', { credentials: 'same-origin' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { granted?: boolean };
    rememberAccess(data.granted === true);
    return data.granted === true ? 'granted' : 'denied';
  } catch {
    return readStored(GRANTED_KEY) === '1' ? 'offline' : 'denied';
  }
}

export type SubmitResult = 'granted' | 'wrong' | 'unreachable';

export async function submitCode(
  code: string,
  fetchImpl: typeof fetch = fetch,
): Promise<SubmitResult> {
  try {
    const res = await fetchImpl('/api/access', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    if (res.status === 401) {
      rememberAccess(false);
      return 'wrong';
    }
    if (!res.ok) return 'unreachable';
    rememberAccess(true);
    return 'granted';
  } catch {
    return 'unreachable';
  }
}

function rememberAccess(granted: boolean): void {
  writeStored(GRANTED_KEY, granted ? '1' : null);
}

/** Reads the code from a link and returns the URL without it. */
export function takeCodeFromUrl(href: string): { code: string | null; cleanUrl: string } {
  const url = new URL(href);
  const code = url.searchParams.get(CODE_PARAM);
  url.searchParams.delete(CODE_PARAM);
  return { code: code?.trim() || null, cleanUrl: `${url.pathname}${url.search}${url.hash}` };
}

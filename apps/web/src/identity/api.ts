/**
 * Calls to the identity part of the server (`/api/identity/*`). Requests that
 * need an identity carry a short session code signed by the device key.
 */
import { createSignedCode } from '@beroun/records';
import { RecordsApiError, type ClientIdentity } from '@beroun/records/client';

async function authHeaders(who: ClientIdentity | null): Promise<Record<string, string>> {
  if (!who) return {};
  const token = await createSignedCode('session', { identity: who.identity }, who.signer, {
    ttlSeconds: 300,
  });
  return { Authorization: `Signed ${token}` };
}

export async function identityCall<T>(
  who: ClientIdentity | null,
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(`/api/identity${path}`, {
    method,
    credentials: 'same-origin',
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(await authHeaders(who)),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as
    (T & { error?: string; message?: string }) | null;
  if (!res.ok) {
    throw new RecordsApiError(
      res.status,
      json?.error ?? 'http_error',
      json?.message ?? `Server odpověděl ${res.status}.`,
    );
  }
  return json as T;
}

export interface RecoveryView {
  id: string;
  identity: string;
  method: 'bank' | 'office' | 'parent' | 'friends';
  status: 'waiting_helper' | 'waiting_period' | 'ready' | 'stopped' | 'done';
  attestations: number;
  needed: number;
  waitUntil: string | null;
  canSkipWait: boolean;
  createdAt: string;
}

export interface InstitutionSummary {
  id: string;
  name: string;
  kind: string;
  description: string | null;
  members: number;
}

export interface InstitutionDetail {
  id: string;
  instance: string;
  name: string;
  kind: string;
  description: string | null;
  members: {
    identity: string;
    role: 'admin' | 'member' | 'readonly';
    title?: string;
    nickname: string | null;
  }[];
}

export interface ChildView {
  identity: string;
  nickname: string | null;
  settings: {
    child: string;
    approveFriends: boolean;
    allowOfferReactions: boolean;
    approvedFriends: string[];
  } | null;
  friends: { identity: string; nickname: string | null }[];
}

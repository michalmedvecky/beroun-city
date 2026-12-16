/**
 * Calls to the presentation part of the server (`/api/presentation`, package 14).
 * Everything here is read with the access cookie; the controls need the
 * presenter cookie, which the server sets after the presenter code.
 */
export type Scene = 'showcase' | 'room' | 'federation' | 'trust' | 'assistant';

export const SCENE_LABELS: Record<Scene, string> = {
  showcase: 'Výklad (střídá se sám)',
  room: 'Místnost: QR a živé dění',
  federation: 'Dvě města',
  trust: 'Kdo to drží',
  assistant: 'Medvěd',
};

export interface PresentationState {
  epoch: number;
  resetAt: string | null;
  scene: Scene;
  clockSpeed: number;
  lowThresholds: boolean;
  presenter: boolean;
  presenterEnabled: boolean;
  inside: number;
  operator: Record<string, boolean>;
}

export interface DisplayEvent {
  seq: number;
  kind: 'identity' | 'vote' | 'defect' | 'post' | 'friends' | 'message' | 'badge' | 'offer';
  instance: string;
  instanceName: string;
  at: string;
  text: string;
  lat?: number;
  lon?: number;
  count?: number;
}

export interface DelegationView {
  hash: string;
  createdAt: string;
  validUntil: string;
  key: string;
  signature: string;
  signedBy: string;
}

export interface OperatorStatus {
  instance: string;
  active: boolean;
  delegation: DelegationView | null;
  revoked: { hash: string; revokedAt: string; revocation: string | null } | null;
}

export interface TrustView {
  instance: string;
  instanceName: string;
  cityKey: string;
  holders: { label: string; token: string }[];
  holdersNeeded: number;
  operator: OperatorStatus;
  agents: { role: string; validUntil: string; hash: string }[];
  witnesses: { instance: string; name: string; since: string; hash: string }[];
  copies: { label: string; where: string }[];
  lastCheckpoint: { seq: number; hash: string; issuedAt: string; count: number } | null;
}

export interface FederationInstance {
  id: string;
  name: string;
  did: string;
  key: string;
  recognizes: { instance: string; name: string; scopes: string[]; hash: string; since: string }[];
  records: number;
  lastHour: number;
  visitors: number;
  events: DisplayEvent[];
}

export interface FederationView {
  instances: FederationInstance[];
  exchanged: string[];
  notExchanged: string[];
}

export interface PreflightCheck {
  id: string;
  label: string;
  status: 'ok' | 'warn' | 'fail';
  detail: string;
}

export class PresentationError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function presentationCall<T>(
  path: string,
  init: {
    method?: 'GET' | 'POST' | 'DELETE';
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
): Promise<T> {
  const res = await fetch(`/api/presentation${path}`, {
    method: init.method ?? 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...init.headers,
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const json = (await res.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!res.ok) {
    throw new PresentationError(res.status, json?.message ?? `Server odpověděl ${res.status}.`);
  }
  return json as T;
}

export const control = (path: string, body: unknown = {}) =>
  presentationCall<unknown>(`/control/${path}`, { method: 'POST', body });

export function shortHash(text: string, length = 10): string {
  return text.length > length + 2 ? `${text.slice(0, length)}…` : text;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('cs-CZ', {
    timeZone: 'Europe/Prague',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

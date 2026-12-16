/**
 * Signed codes of the identity feature: friend codes, counter codes, device
 * links and recovery codes. They are shown as QR codes and as text. The kinds
 * are the same as on the server (apps/server/src/features/identity/codes.ts).
 */
import {
  CodeError,
  createSignedCode,
  fromBase64Url,
  verifySignedCode,
  type Signer,
} from '@beroun/records';
import { recordsClient } from '../records/client';

export const CODE_KINDS = {
  friend: 'friend',
  verifyOffice: 'verify-office',
  verifyParent: 'verify-parent',
  deviceLink: 'device-link',
  recovery: 'recovery',
} as const;

export type CodeKind = (typeof CODE_KINDS)[keyof typeof CODE_KINDS];

/** How long each kind of code is valid, in seconds. A friend code is short on purpose. */
export const CODE_SECONDS: Record<CodeKind, number> = {
  friend: 120,
  'verify-office': 900,
  'verify-parent': 900,
  'device-link': 300,
  recovery: 900,
};

export interface PersonCodeData {
  identity: string;
  nickname?: string;
}
export interface InstanceCodeData extends PersonCodeData {
  instance: string;
}
export interface LinkCodeData {
  label?: string;
}

export function makeCode<D>(
  kind: CodeKind,
  data: D,
  signer: Signer,
  options: { ttlSeconds?: number; now?: Date } = {},
): Promise<string> {
  return createSignedCode(kind, data, signer, {
    ttlSeconds: options.ttlSeconds ?? CODE_SECONDS[kind],
    now: options.now,
  });
}

/** Reads what is inside a code without checking anything. Only for choosing the right screen. */
export function peekCode(
  code: string,
): { kind: string; data: Record<string, unknown>; expiresAt: string } | null {
  const [payload] = code.trim().split('.');
  if (!payload) return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(payload))) as {
      kind?: unknown;
      data?: unknown;
      expiresAt?: unknown;
    };
    if (typeof parsed.kind !== 'string' || typeof parsed.expiresAt !== 'string') return null;
    return {
      kind: parsed.kind,
      data: (parsed.data ?? {}) as Record<string, unknown>,
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}

/** A quick check of pasted text before anything is sent: is it a code at all? */
export function checkCodeShape(code: string): string | null {
  return peekCode(code) && code.trim().split('.').length === 3 ? null : 'Tohle není platný kód.';
}

export interface CheckedCode<D> {
  data: D;
  key: string;
  expiresAt: string;
}

/**
 * Checks a code of a person: the signature, the kind and the time, and that the
 * key really belongs to the identity named inside. A code made up by someone
 * else for a stranger's identity is refused here. The server checks it again.
 */
export async function checkPersonCode<D extends PersonCodeData>(
  code: string,
  kind: CodeKind,
): Promise<CheckedCode<D>> {
  const verified = await verifySignedCode<D>(code, { kind });
  const identity = verified.data?.identity;
  if (typeof identity !== 'string') throw new CodeError('malformed', 'Tohle není platný kód.');
  let info;
  try {
    info = await recordsClient.identityInfo(identity);
  } catch {
    throw new CodeError('untrusted_key', 'Tuhle identitu server nezná. Kód je podvržený.');
  }
  const key = info.keys.find((k) => k.key === verified.key);
  if (!key || key.revokedAt) {
    throw new CodeError(
      'untrusted_key',
      'Kód je podvržený: klíč, kterým je podepsaný, k téhle identitě nepatří nebo je zamčený.',
    );
  }
  return { data: verified.data, key: verified.key, expiresAt: verified.expiresAt };
}

export function codeErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Něco se nepovedlo.';
}

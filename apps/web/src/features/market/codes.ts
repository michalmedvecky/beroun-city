/**
 * Signed codes of the market: the code on a parking space and the entry code
 * of a charging permit. They use the signed codes of package 02
 * (`createSignedCode`, `verifySignedCode`); a code made up by someone else does
 * not pass, and the screen says why.
 */
import { CodeError, createSignedCode, verifySignedCode, type IdentityInfo } from '@beroun/records';
import { currentIdentity, recordsClient } from '../../records/client';

export const MARKET_CODE_KINDS = {
  parking: 'market-parking',
  permit: 'market-permit',
  card: 'market-card',
} as const;

export const PARKING_CODE_SECONDS = 400 * 24 * 3600;
export const PERMIT_CODE_SECONDS = 120;
export const CARD_CODE_SECONDS = 90;

export interface ParkingCodeData {
  owner: string;
  /** First offer of the series; stays the same when the offer is extended. */
  series: string;
  title: string;
}
export interface PermitCodeData {
  permit: string;
  offer: string;
  holder: string;
}
export interface CardCodeData {
  identity: string;
  nickname?: string;
  tier: string;
}

async function signer() {
  const who = await currentIdentity();
  if (!who) throw new Error('Nejdřív je potřeba identita v tomhle zařízení.');
  return who;
}

export async function makeMarketCode<D>(
  kind: string,
  data: D,
  ttlSeconds: number,
): Promise<string> {
  const who = await signer();
  return createSignedCode(kind, data, who.signer, { ttlSeconds });
}

type KeyLookup = (identity: string) => Promise<IdentityInfo>;

/**
 * Checks a code of a person: signature, kind and time, and that the signing key
 * really belongs to the identity named inside. Someone else's key, or an
 * identity the server does not know, means a forgery.
 */
export async function checkSignedByIdentity<D extends { [key: string]: unknown }>(
  code: string,
  kind: string,
  identityOf: (data: D) => string,
  lookup: KeyLookup = (id) => recordsClient.identityInfo(id),
  now?: number,
): Promise<{ data: D; key: string; issuedAt: string; expiresAt: string }> {
  const verified = await verifySignedCode<D>(code, { kind, now });
  const identity = verified.data ? identityOf(verified.data) : undefined;
  if (typeof identity !== 'string') throw new CodeError('malformed', 'Tohle není platný kód.');
  let info: IdentityInfo;
  try {
    info = await lookup(identity);
  } catch {
    throw new CodeError('untrusted_key', 'Tuhle identitu server nezná. Kód je podvržený.');
  }
  const key = info.keys.find((k) => k.key === verified.key);
  if (!key || key.revokedAt) {
    throw new CodeError(
      'untrusted_key',
      'Kód je podvržený: klíč, kterým je podepsaný, k té identitě nepatří nebo je zamčený.',
    );
  }
  return {
    data: verified.data,
    key: verified.key,
    issuedAt: verified.issuedAt,
    expiresAt: verified.expiresAt,
  };
}

export const checkParkingCode = (code: string, lookup?: KeyLookup, now?: number) =>
  checkSignedByIdentity<ParkingCodeData & Record<string, unknown>>(
    code,
    MARKET_CODE_KINDS.parking,
    (d) => d.owner,
    lookup,
    now,
  );

export const checkCardCode = (code: string, lookup?: KeyLookup, now?: number) =>
  checkSignedByIdentity<CardCodeData & Record<string, unknown>>(
    code,
    MARKET_CODE_KINDS.card,
    (d) => d.identity,
    lookup,
    now,
  );

export const checkPermitCode = (code: string, lookup?: KeyLookup, now?: number) =>
  checkSignedByIdentity<PermitCodeData & Record<string, unknown>>(
    code,
    MARKET_CODE_KINDS.permit,
    (d) => d.holder,
    lookup,
    now,
  );

/** Where a printed parking code points: the app opens the offer. */
export function parkingCodeUrl(code: string, origin = window.location.origin): string {
  return `${origin}/app/sousede/kod?c=${encodeURIComponent(code)}`;
}

/** A scanned QR may be a link to the app or the bare code. */
export function extractCode(scanned: string): string {
  const text = scanned.trim();
  if (/^https?:\/\//i.test(text)) {
    try {
      return new URL(text).searchParams.get('c') ?? text;
    } catch {
      return text;
    }
  }
  return text;
}

export function codeMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Kód se nepodařilo ověřit.';
}

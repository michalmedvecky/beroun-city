/**
 * Ballots: RSA blind signatures (RFC 9474, RSABSSA-SHA384-PSS-Deterministic)
 * through the maintained library @cloudflare/blindrsa-ts, on WebCrypto.
 *
 * The voter makes a random message, blinds it and sends only the blinded form
 * to the issuer, who signs it after checking the right to vote. The voter
 * unblinds the signature and later submits (message, signature) with the vote.
 * The issuer signs blind, so the signature cannot be matched to the issuance by
 * the maths alone. One key per poll and per voter's instance, so that a
 * regional result can be split by town without knowing who voted.
 *
 * Ballot string in the vote record: `v1.<instance>.<message>.<signature>`
 * (base64url, no dots inside).
 */
import { RSABSSA } from '@cloudflare/blindrsa-ts';
import type { webcrypto } from 'node:crypto';

type Jwk = webcrypto.JsonWebKey;

export const BALLOT_PREFIX = 'v1.';
/** What package 04's seed writes: ballots that no key signed. Only server tools may write them. */
export const SEED_BALLOT_PREFIX = 'demo-lístek-';

const suite = RSABSSA.SHA384.PSS.Deterministic();

export interface ParsedBallot {
  instance: string;
  message: Uint8Array;
  signature: Uint8Array;
  /** The message as text, the identity of the ballot (spent once). */
  token: string;
}

export function b64u(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64url');
}

export function fromB64u(text: string): Uint8Array {
  return new Uint8Array(Buffer.from(text, 'base64url'));
}

export function parseBallot(text: string): ParsedBallot | null {
  if (!text.startsWith(BALLOT_PREFIX)) return null;
  const parts = text.slice(BALLOT_PREFIX.length).split('.');
  if (parts.length !== 3) return null;
  const [instance, message, signature] = parts as [string, string, string];
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(instance)) return null;
  if (!/^[A-Za-z0-9_-]{16,200}$/.test(message) || !/^[A-Za-z0-9_-]{100,600}$/.test(signature)) {
    return null;
  }
  return { instance, message: fromB64u(message), signature: fromB64u(signature), token: message };
}

export interface IssuerKeyPair {
  publicJwk: Jwk;
  privateJwk: Jwk;
}

export async function generateIssuerKey(): Promise<IssuerKeyPair> {
  const pair = await suite.generateKey({
    modulusLength: 2048,
    publicExponent: Uint8Array.from([1, 0, 1]),
  });
  return {
    publicJwk: await crypto.subtle.exportKey('jwk', pair.publicKey),
    privateJwk: await crypto.subtle.exportKey('jwk', pair.privateKey),
  };
}

const ALGORITHM = { name: 'RSA-PSS', hash: 'SHA-384' };

export async function importPublic(jwk: Jwk): Promise<CryptoKey> {
  return crypto.subtle.importKey('jwk', jwk, ALGORITHM, true, ['verify']);
}

export async function importPrivate(jwk: Jwk): Promise<CryptoKey> {
  return crypto.subtle.importKey('jwk', jwk, ALGORITHM, true, ['sign']);
}

/** The issuer signs a blinded message. It learns nothing about the message. */
export async function blindSign(privateJwk: Jwk, blinded: Uint8Array): Promise<Uint8Array> {
  return suite.blindSign(await importPrivate(privateJwk), blinded);
}

/** Does the signature on the message verify under the issuer's public key? */
export async function verifyBallot(publicJwk: Jwk, ballot: ParsedBallot): Promise<boolean> {
  try {
    return await suite.verify(await importPublic(publicJwk), ballot.signature, ballot.message);
  } catch {
    return false;
  }
}

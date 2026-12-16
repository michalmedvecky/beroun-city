/**
 * The voter's side of a ballot: blind signature, one-time key, receipt.
 *
 * 1. Make a random message and blind it with the public key of the issuer
 *    (RSABSSA, RFC 9474, library @cloudflare/blindrsa-ts on WebCrypto).
 * 2. Send only the blinded message, signed in with the identity. The server
 *    checks the right to vote and that this identity has no ballot yet, writes
 *    the public "took a ballot" record and signs the blinded message.
 * 3. Unblind: now there is a signed ballot the issuer cannot match to step 2.
 * 4. Sign the vote with a new one-time key and send it as a record.
 *
 * The ballot waits in this browser (localStorage, per identity) until the vote
 * is sent, so a lost connection between the steps does not lose the ballot.
 */
import { RSABSSA } from '@cloudflare/blindrsa-ts';
import {
  createRecord,
  generateDeviceKey,
  signerFromKeyPair,
  type BodyOf,
  type RecordItem,
} from '@beroun/records';
import { identityStore } from '../../identity/store';
import { recordsClient } from '../../records/client';
import { votingCall } from './api';

export const suite = RSABSSA.SHA384.PSS.Deterministic();

export function toB64u(bytes: Uint8Array): string {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromB64u(text: string): Uint8Array {
  const padded =
    text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4);
  const raw = atob(padded);
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

export async function importIssuerKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey('jwk', jwk, { name: 'RSA-PSS', hash: 'SHA-384' }, true, [
    'verify',
  ]);
}

export interface StoredBallot {
  ballot: string;
  instance: string;
  issuance: string;
  takenAt: string;
}

export interface Receipt {
  voteHash: string;
  castAt: string;
  instance: string;
  issuance: string;
  ballot: string;
}

const ballotKey = (identity: string, poll: string) => `voting.ballot:${identity}:${poll}`;
const receiptKey = (identity: string, poll: string) => `voting.receipt:${identity}:${poll}`;

function readJson<T>(key: string): T | null {
  try {
    const text = localStorage.getItem(key);
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
}

export function loadReceipt(identity: string, poll: string): Receipt | null {
  return readJson<Receipt>(receiptKey(identity, poll));
}

export function loadStoredBallot(identity: string, poll: string): StoredBallot | null {
  return readJson<StoredBallot>(ballotKey(identity, poll));
}

export type Step = 'ballot' | 'vote' | 'receipt';

export interface CastResult {
  receipt: Receipt;
  issuanceItem: RecordItem | null;
  voteItem: RecordItem;
  /** True when the ballot was taken in this very action (not found waiting from before). */
  tookBallot: boolean;
}

/** Takes a ballot (when there is none yet), signs the vote with a one-time key and sends it. */
export async function takeBallotAndVote(input: {
  poll: string;
  instance: string;
  choices: BodyOf<'vote'>['choices'];
  onStep?: (step: Step) => void;
}): Promise<CastResult> {
  const who = await identityStore.current();
  let stored = loadStoredBallot(who.identity, input.poll);
  let issuanceItem: RecordItem | null = null;
  let tookBallot = false;
  if (!stored) {
    input.onStep?.('ballot');
    const issuer = await votingCall<{ publicKey: JsonWebKey }>(
      'GET',
      `/polls/${input.poll}/issuer?instance=${encodeURIComponent(input.instance)}`,
    );
    const publicKey = await importIssuerKey(issuer.publicKey);
    const message = crypto.getRandomValues(new Uint8Array(32));
    const { blindedMsg, inv } = await suite.blind(publicKey, message);
    const taken = await votingCall<{ instance: string; blindSignature: string; issuance: string }>(
      'POST',
      `/polls/${input.poll}/ballot`,
      { auth: true, body: { blinded: toB64u(blindedMsg), instance: input.instance } },
    );
    const signature = await suite.finalize(publicKey, message, fromB64u(taken.blindSignature), inv);
    const ballot = `v1.${taken.instance}.${toB64u(message)}.${toB64u(signature)}`;
    stored = {
      ballot,
      instance: taken.instance,
      issuance: taken.issuance,
      takenAt: new Date().toISOString(),
    };
    localStorage.setItem(ballotKey(who.identity, input.poll), JSON.stringify(stored));
    tookBallot = true;
    const fetched = await recordsClient.get(taken.issuance).catch(() => null);
    if (fetched && 'record' in fetched) issuanceItem = fetched;
  }
  input.onStep?.('vote');
  // A new key for this vote only: it is not tied to the identity or to the device key.
  const oneTime = await signerFromKeyPair(await generateDeviceKey());
  const record = await createRecord(
    'vote',
    { poll: input.poll, choices: input.choices, ballot: stored.ballot },
    { instance: stored.instance, author: oneTime.key, signer: oneTime },
  );
  const voteItem = await recordsClient.submit(record);
  const receipt: Receipt = {
    voteHash: voteItem.hash,
    castAt: voteItem.receivedAt,
    instance: stored.instance,
    issuance: stored.issuance,
    ballot: stored.ballot,
  };
  localStorage.setItem(receiptKey(who.identity, input.poll), JSON.stringify(receipt));
  localStorage.removeItem(ballotKey(who.identity, input.poll));
  input.onStep?.('receipt');
  return { receipt, issuanceItem, voteItem, tookBallot };
}

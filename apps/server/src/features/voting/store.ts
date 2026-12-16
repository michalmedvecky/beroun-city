/**
 * Tables of the voting feature. Not records: keys of the ballot issuer and the
 * list of spent ballots. Kept in the database of the demo next to the records.
 */
import type { webcrypto } from 'node:crypto';
import type { RecordService } from '../../records/index.js';
import { generateIssuerKey, type IssuerKeyPair } from './ballot.js';

type Jwk = webcrypto.JsonWebKey;

export const VOTING_SCHEMA = `
CREATE TABLE IF NOT EXISTS voting_keys (
  poll TEXT NOT NULL,
  scope TEXT NOT NULL,
  public_jwk TEXT NOT NULL,
  private_jwk TEXT NOT NULL,
  PRIMARY KEY (poll, scope)
);
CREATE TABLE IF NOT EXISTS voting_spent (
  poll TEXT NOT NULL,
  token TEXT NOT NULL,
  PRIMARY KEY (poll, token)
);`;

const pendingBy = new WeakMap<RecordService, Map<string, Promise<IssuerKeyPair>>>();

/** The issuer key for a poll and the voter's instance. Made on first use. */
export async function issuerKey(
  records: RecordService,
  poll: string,
  scope: string,
): Promise<IssuerKeyPair> {
  const id = `${poll}/${scope}`;
  let pending = pendingBy.get(records);
  if (!pending) pendingBy.set(records, (pending = new Map()));
  const read = () =>
    records.db.get<{ public_jwk: string; private_jwk: string }>(
      'SELECT public_jwk, private_jwk FROM voting_keys WHERE poll = :poll AND scope = :scope',
      { poll, scope },
    );
  const found = read();
  if (found) {
    return {
      publicJwk: JSON.parse(found.public_jwk) as Jwk,
      privateJwk: JSON.parse(found.private_jwk) as Jwk,
    };
  }
  let making = pending.get(id);
  if (!making) {
    making = generateIssuerKey().then((pair) => {
      records.db.run(
        'INSERT OR IGNORE INTO voting_keys (poll, scope, public_jwk, private_jwk) VALUES (:poll, :scope, :pub, :priv)',
        {
          poll,
          scope,
          pub: JSON.stringify(pair.publicJwk),
          priv: JSON.stringify(pair.privateJwk),
        },
      );
      const stored = read();
      return {
        publicJwk: JSON.parse(stored?.public_jwk ?? JSON.stringify(pair.publicJwk)) as Jwk,
        privateJwk: JSON.parse(stored?.private_jwk ?? JSON.stringify(pair.privateJwk)) as Jwk,
      };
    });
    pending.set(id, making);
    making.finally(() => pending.delete(id)).catch(() => {});
  }
  return making;
}

/** Marks a ballot as spent. False when it already was. */
export function spendBallot(records: RecordService, poll: string, token: string): boolean {
  const result = records.db.run(
    'INSERT OR IGNORE INTO voting_spent (poll, token) VALUES (:poll, :token)',
    { poll, token },
  );
  return Number(result.changes) === 1;
}

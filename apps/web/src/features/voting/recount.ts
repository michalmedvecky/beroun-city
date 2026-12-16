/**
 * "Přepočítat u mě": the browser downloads the public list of votes and the
 * public keys of the issuer, checks every ballot and counts. It does not use
 * the server's tally, so it can disagree with it, and then says so.
 */
import { fromB64u, importIssuerKey, suite } from './ballot';
import {
  votingCall,
  type PollSummary,
  type Results,
  type VoteListEntry,
  type VotesResponse,
} from './api';

export interface Recount {
  total: number;
  /** Ballots whose blind signature checked out against the issuer's public key. */
  verified: number;
  /** Ballots written by server tools (the seed), which no key signed. They are counted, but cannot be checked. */
  placeholders: number;
  /** Votes with a bad signature, a repeated ballot or an unknown option. They are not counted. */
  rejected: number;
  options: { id: string; label: string; votes: number; points: number }[];
  byInstance: Record<string, number>;
  /** Does it match the tally of the server? */
  matchesServer: boolean;
  differences: string[];
}

const PLACEHOLDER = 'demo-lístek-';

export function parseBallot(text: string) {
  if (!text.startsWith('v1.')) return null;
  const parts = text.slice(3).split('.');
  if (parts.length !== 3) return null;
  return {
    instance: parts[0] as string,
    message: parts[1] as string,
    signature: parts[2] as string,
  };
}

/** Counts a list of votes. Pure: the verification of signatures is passed in. */
export async function countVotes(
  poll: Pick<PollSummary, 'options'>,
  votes: VoteListEntry[],
  verify: (ballot: NonNullable<ReturnType<typeof parseBallot>>) => Promise<boolean>,
): Promise<Omit<Recount, 'matchesServer' | 'differences'>> {
  const options = poll.options.map((o) => ({ id: o.id, label: o.label, votes: 0, points: 0 }));
  const byId = new Map(options.map((o) => [o.id, o]));
  const seen = new Set<string>();
  const byInstance: Record<string, number> = {};
  let verified = 0;
  let placeholders = 0;
  let rejected = 0;
  for (const vote of votes) {
    if (seen.has(vote.ballot)) {
      rejected += 1;
      continue;
    }
    const parsed = parseBallot(vote.ballot);
    if (parsed) {
      if (!(await verify(parsed))) {
        rejected += 1;
        continue;
      }
      verified += 1;
    } else if (vote.ballot.startsWith(PLACEHOLDER)) {
      placeholders += 1;
    } else {
      rejected += 1;
      continue;
    }
    seen.add(vote.ballot);
    byInstance[vote.instance] = (byInstance[vote.instance] ?? 0) + 1;
    for (const choice of vote.choices) {
      const option = byId.get(choice.option);
      if (!option) continue;
      option.votes += 1;
      option.points += choice.points ?? 0;
    }
  }
  return { total: verified + placeholders, verified, placeholders, rejected, options, byInstance };
}

export function compareWithServer(
  mine: Pick<Recount, 'options' | 'total'>,
  server: Results,
): string[] {
  const differences: string[] = [];
  if (mine.total !== server.votes) {
    differences.push(`počet hlasů: u tebe ${mine.total}, na serveru ${server.votes}`);
  }
  for (const option of server.options) {
    const own = mine.options.find((o) => o.id === option.id);
    if (!own || own.votes !== option.votes || own.points !== option.points) {
      differences.push(
        `možnost „${option.label}“: u tebe ${own?.votes ?? 0}, na serveru ${option.votes}`,
      );
    }
  }
  return differences;
}

export async function recountPoll(
  poll: Pick<PollSummary, 'hash' | 'options'>,
  response: VotesResponse,
): Promise<Recount> {
  if (!response.visible || !response.votes || !response.results) {
    throw new Error('Seznam hlasů ještě není zveřejněný.');
  }
  const keys = new Map<string, Promise<CryptoKey>>();
  const keyFor = (instance: string) => {
    let found = keys.get(instance);
    if (!found) {
      found = votingCall<{ publicKey: JsonWebKey }>(
        'GET',
        `/polls/${poll.hash}/issuer?instance=${encodeURIComponent(instance)}`,
      ).then((r) => importIssuerKey(r.publicKey));
      keys.set(instance, found);
    }
    return found;
  };
  const counted = await countVotes(poll, response.votes, async (ballot) => {
    try {
      const key = await keyFor(ballot.instance);
      return await suite.verify(key, fromB64u(ballot.signature), fromB64u(ballot.message));
    } catch {
      return false;
    }
  });
  const differences = compareWithServer(counted, response.results);
  return { ...counted, matchesServer: differences.length === 0, differences };
}

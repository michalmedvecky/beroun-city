/**
 * What the server derives from the records of voting: phase of a poll, who may
 * vote, when a result may be shown, tally, commitments and debts. Everything is
 * computed from signed records and the injected clock (`records.now`).
 */
import {
  RecordTypes,
  institutionIdForHash,
  tierRank,
  type BodyOf,
  type RecordItem,
  type SignedRecord,
  type Tier,
} from '@beroun/records';
import type { RecordService } from '../../records/index.js';
import { institutionsOf, latestCredential, nicknameOf } from '../identity/state.js';
import { BALLOT_PREFIX, SEED_BALLOT_PREFIX, parseBallot } from './ballot.js';
import type { VotingConfig } from './config.js';

export type PollBody = BodyOf<'poll'>;
export type PollRecord = SignedRecord<string, PollBody>;
export type ProposalBody = BodyOf<'proposal'>;

/** Nobody below this tier votes, whatever the poll says: anonymous and visitors cannot. */
export const VOTING_FLOOR: Tier = 'resident';

export type Phase = 'upcoming' | 'open' | 'closed';

export interface PollView {
  hash: string;
  record: PollRecord;
  body: PollBody;
  instance: string;
  /** Institution that announced the poll. */
  institution: string | null;
}

function toPoll(item: RecordItem): PollView {
  const record = item.record as PollRecord;
  return {
    hash: item.hash,
    record,
    body: record.body,
    instance: item.instance,
    institution: record.actingFor ?? null,
  };
}

export function loadPoll(records: RecordService, hash: string): PollView | null {
  const item = records.get(hash, null);
  if (!item || item.status !== 'active' || item.record.$type !== RecordTypes.poll.type) return null;
  return toPoll(item);
}

/** Active polls, newest first. `instance` keeps those of the instance or open to its people. */
export function listPolls(records: RecordService, instance?: string): PollView[] {
  const polls: PollView[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 10; page++) {
    const result = records.query(
      { types: [RecordTypes.poll.type], limit: 200, cursor: cursor ? Number(cursor) : undefined },
      null,
    );
    polls.push(...result.items.map(toPoll));
    if (!result.cursor) break;
    cursor = result.cursor;
  }
  return polls
    .filter(
      (poll) =>
        !instance ||
        poll.instance === instance ||
        poll.body.eligibility.instances.includes(instance),
    )
    .sort((a, b) => b.body.opensAt.localeCompare(a.body.opensAt));
}

export function phaseOf(body: PollBody, now: number): Phase {
  if (now < Date.parse(body.opensAt)) return 'upcoming';
  return now < Date.parse(body.closesAt) ? 'open' : 'closed';
}

export function countBy(
  records: RecordService,
  type: string,
  subject: string,
): { total: number; byInstance: Record<string, number> } {
  const rows = records.db.all<{ instance: string; n: number }>(
    `SELECT instance, COUNT(*) AS n FROM records
      WHERE type = :type AND subject = :subject AND status = 'active' AND json IS NOT NULL
      GROUP BY instance`,
    { type, subject },
  );
  const byInstance: Record<string, number> = {};
  let total = 0;
  for (const row of rows) {
    byInstance[row.instance] = row.n;
    total += row.n;
  }
  return { total, byInstance };
}

export function participantsOf(records: RecordService, poll: string) {
  return countBy(records, RecordTypes.ballotIssuance.type, poll);
}

export function voteCountOf(records: RecordService, poll: string): number {
  return countBy(records, RecordTypes.vote.type, poll).total;
}

export type ResultsReason = 'threshold' | 'notYet' | null;

/**
 * May the result (and so the list of votes) be shown? Needs the threshold of
 * votes, and for everything but the weekly question also the time of results
 * (`resultsAt`, else the close). The weekly question shows live once it is over
 * the threshold.
 */
export function resultsGate(
  body: PollBody,
  votes: number,
  now: number,
  config: VotingConfig,
): { visible: boolean; reason: ResultsReason } {
  if (votes < config.resultsThreshold) return { visible: false, reason: 'threshold' };
  if (body.kind === 'weekly') return { visible: true, reason: null };
  const at = Date.parse(body.resultsAt ?? body.closesAt);
  return now >= at ? { visible: true, reason: null } : { visible: false, reason: 'notYet' };
}

export interface VoteView {
  hash: string;
  receivedAt: string;
  instance: string;
  choices: BodyOf<'vote'>['choices'];
  ballot: string;
}

export function loadVotes(records: RecordService, poll: string): VoteView[] {
  const rows = records.db.all<{ hash: string; json: string; received_at: number }>(
    `SELECT hash, json, received_at FROM records
      WHERE type = :type AND subject = :poll AND status = 'active' AND json IS NOT NULL ORDER BY seq`,
    { type: RecordTypes.vote.type, poll },
  );
  return rows.map((row) => {
    const record = JSON.parse(row.json) as SignedRecord<string, BodyOf<'vote'>>;
    return {
      hash: row.hash,
      receivedAt: new Date(row.received_at).toISOString(),
      instance: voteInstance(record.instance, record.body.ballot),
      choices: record.body.choices,
      ballot: record.body.ballot,
    };
  });
}

/** The town a vote belongs to: from the ballot (real ones) or from the record (seeded ones). */
export function voteInstance(recordInstance: string, ballot: string): string {
  return parseBallot(ballot)?.instance ?? recordInstance;
}

export interface Tally {
  votes: number;
  options: { id: string; label: string; votes: number; points: number }[];
}

export interface Results extends Tally {
  byInstance: Record<string, Tally>;
  /** Votes with the placeholder ballot of the seed: nobody can check them with a key. */
  unverifiable: number;
}

function tallyOf(body: PollBody, votes: VoteView[]): Tally {
  const options = body.options.map((o) => ({ id: o.id, label: o.label, votes: 0, points: 0 }));
  const byId = new Map(options.map((o) => [o.id, o]));
  for (const vote of votes) {
    for (const choice of vote.choices) {
      const option = byId.get(choice.option);
      if (!option) continue;
      option.votes += 1;
      option.points += choice.points ?? 0;
    }
  }
  return { votes: votes.length, options };
}

/** The tally of all valid votes, once per ballot, and split by the voters' towns. */
export function computeResults(body: PollBody, all: VoteView[]): Results {
  const seen = new Set<string>();
  const votes = all.filter((vote) => {
    if (seen.has(vote.ballot)) return false;
    seen.add(vote.ballot);
    return true;
  });
  const byInstance: Record<string, Tally> = {};
  for (const instance of new Set(votes.map((v) => v.instance))) {
    byInstance[instance] = tallyOf(
      body,
      votes.filter((v) => v.instance === instance),
    );
  }
  return {
    ...tallyOf(body, votes),
    byInstance,
    unverifiable: votes.filter((v) => v.ballot.startsWith(SEED_BALLOT_PREFIX)).length,
  };
}

// ------------------------------------------------------------------ eligibility

export interface Eligibility {
  eligible: boolean;
  /** Czech explanation for the voter, also when eligible. */
  reason: string;
  /** The instance whose confirmation makes this identity a voter here. */
  instance: string | null;
  alreadyIssued: boolean;
}

const TIER_NAMES: Record<Tier, string> = {
  anonymous: 'anonymní identita',
  visitor: 'návštěvník',
  resident: 'bydlí v obci',
  citizen: 'občan',
};

export function effectiveMinTier(body: PollBody): Tier {
  return tierRank(body.eligibility.minTier) < tierRank(VOTING_FLOOR)
    ? VOTING_FLOOR
    : body.eligibility.minTier;
}

export function hasIssuance(records: RecordService, poll: string, voter: string): boolean {
  return !!records.db.get(
    `SELECT 1 AS one FROM records WHERE type = :type AND subject = :poll AND status = 'active'
       AND json_extract(json, '$.body.voter') = :voter LIMIT 1`,
    { type: RecordTypes.ballotIssuance.type, poll, voter },
  );
}

/**
 * May this identity take a ballot for the poll? Own confirmations count in
 * every instance that may vote (recognition from another town gives only a
 * visitor, who never votes). The age comes from the private confirmation, not
 * from the profile.
 */
export function eligibilityOf(
  records: RecordService,
  poll: PollView,
  identity: string,
  preferInstance?: string,
): Eligibility {
  const body = poll.body;
  const need = effectiveMinTier(body);
  const alreadyIssued = hasIssuance(records, poll.hash, identity);
  const lines: string[] = [];
  const candidates = [...body.eligibility.instances].sort((a, b) =>
    a === preferInstance ? -1 : b === preferInstance ? 1 : 0,
  );
  let best: Tier = 'anonymous';
  for (const instance of candidates) {
    const effective = records.effectiveTier(identity, instance);
    const own = effective.via === 'credential' ? effective.tier : 'anonymous';
    if (tierRank(own) > tierRank(best)) best = own;
    if (tierRank(own) < tierRank(need)) continue;
    const ages = body.eligibility.ageGroups;
    if (ages?.length) {
      const age = latestCredential(records, identity, instance)?.ageGroup;
      if (!age || !ages.includes(age)) {
        lines.push(
          'Tohle hlasování je jen pro určitý věk a podle tvého potvrzení do něj nepatříš.',
        );
        continue;
      }
    }
    if (alreadyIssued) {
      return {
        eligible: false,
        instance,
        alreadyIssued,
        reason:
          'Lístek sis už vyzvedl(a). Jeden člověk má jeden hlas, i kdyby chtěl hlasovat z jiného zařízení.',
      };
    }
    return {
      eligible: true,
      instance,
      alreadyIssued,
      reason: 'Můžeš hlasovat.',
    };
  }
  if (alreadyIssued) {
    return {
      eligible: false,
      instance: null,
      alreadyIssued,
      reason: 'Lístek sis už vyzvedl(a).',
    };
  }
  if (lines.length) return { eligible: false, instance: null, alreadyIssued, reason: lines[0]! };
  const reason =
    best === 'anonymous'
      ? 'Anonymní identita nehlasuje: server by neměl jak poznat, že jsi jeden člověk. Nech se ověřit v sekci Já a ověření.'
      : tierRank(best) < tierRank(need)
        ? `Tady hlasují lidé od stupně „${TIER_NAMES[need]}“. Ty jsi „${TIER_NAMES[best]}“. Návštěvník nehlasuje, protože nedoložil, že v obci bydlí.`
        : 'Do tohohle hlasování nepatříš.';
  return { eligible: false, instance: null, alreadyIssued, reason };
}

// ------------------------------------------------------------------ commitments and debts

export interface CommitmentView {
  hash: string;
  institution: string | null;
  text: string;
  status: BodyOf<'commitment'>['status'];
  dueAt: string | null;
  at: string;
}

export function commitmentFor(records: RecordService, subject: string): CommitmentView | null {
  const row = records.db.get<{ hash: string; json: string; received_at: number }>(
    `SELECT hash, json, received_at FROM records WHERE type = :type AND subject = :subject
       AND status = 'active' AND json IS NOT NULL ORDER BY seq DESC LIMIT 1`,
    { type: RecordTypes.commitment.type, subject },
  );
  if (!row) return null;
  const record = JSON.parse(row.json) as SignedRecord<string, BodyOf<'commitment'>>;
  return {
    hash: row.hash,
    institution: record.actingFor ?? null,
    text: record.body.text,
    status: record.body.status,
    dueAt: record.body.dueAt ?? null,
    at: new Date(row.received_at).toISOString(),
  };
}

export type DebtState = 'none' | 'open' | 'overdue' | 'fulfilled';

export function debtState(
  commitment: CommitmentView | null,
  due: number | null,
  now: number,
): DebtState {
  if (commitment) return 'fulfilled';
  if (due === null) return 'none';
  return now > due ? 'overdue' : 'open';
}

export function institutionName(records: RecordService, id: string | null): string | null {
  if (!id) return null;
  const row = records.institution(id);
  if (!row?.json) return null;
  return (JSON.parse(row.json) as SignedRecord<string, BodyOf<'institution'>>).body.name;
}

// ------------------------------------------------------------------ proposals

export interface ProposalView {
  hash: string;
  instance: string;
  record: SignedRecord<string, ProposalBody>;
  author: string;
  createdAt: string;
}

export function loadProposal(records: RecordService, hash: string): ProposalView | null {
  const item = records.get(hash, null);
  if (!item || item.status !== 'active' || item.record.$type !== RecordTypes.proposal.type) {
    return null;
  }
  return {
    hash,
    instance: item.instance,
    record: item.record as SignedRecord<string, ProposalBody>,
    author: item.record.author,
    createdAt: item.receivedAt,
  };
}

export function listProposals(records: RecordService, instance: string): ProposalView[] {
  const out: ProposalView[] = [];
  let cursor: number | undefined;
  for (let page = 0; page < 5; page++) {
    const result = records.query(
      { types: [RecordTypes.proposal.type], instances: [instance], limit: 200, cursor },
      null,
    );
    for (const item of result.items) {
      out.push({
        hash: item.hash,
        instance: item.instance,
        record: item.record as SignedRecord<string, ProposalBody>,
        author: item.record.author,
        createdAt: item.receivedAt,
      });
    }
    if (!result.cursor) break;
    cursor = Number(result.cursor);
  }
  return out;
}

/** Signatures of a proposal, one per person, in the order they came. */
export function signaturesOf(
  records: RecordService,
  proposal: string,
): { author: string; at: number }[] {
  const rows = records.db.all<{ author: string; received_at: number }>(
    `SELECT author, received_at FROM records WHERE type = :type AND subject = :proposal
       AND status = 'active' AND json IS NOT NULL ORDER BY seq`,
    { type: RecordTypes.proposalSignature.type, proposal },
  );
  const seen = new Set<string>();
  const out: { author: string; at: number }[] = [];
  for (const row of rows) {
    if (seen.has(row.author)) continue;
    seen.add(row.author);
    out.push({ author: row.author, at: row.received_at });
  }
  return out;
}

/** The institution that owes the answer to proposals of an instance: its office, if there is one. */
export function proposalOwner(
  records: RecordService,
  instance: string,
): { id: string; name: string } | null {
  const office = institutionsOf(records, instance).find((i) => i.body.kind === 'office');
  return office ? { id: office.id, name: office.body.name } : null;
}

export interface ProposalSummary {
  hash: string;
  title: string;
  text: string;
  author: string;
  authorName: string | null;
  instance: string;
  createdAt: string;
  signatures: number;
  threshold: number;
  reachedAt: string | null;
  answerBy: string | null;
  signedByMe: boolean;
  commitment: CommitmentView | null;
  debt: DebtState;
  owner: { id: string; name: string } | null;
  media: BodyOf<'proposal'>['media'] | null;
}

export function summarizeProposal(
  records: RecordService,
  proposal: ProposalView,
  config: VotingConfig,
  viewer: string | null,
): ProposalSummary {
  const signatures = signaturesOf(records, proposal.hash);
  const reached = signatures.length >= config.proposalThreshold;
  const reachedAt = reached ? (signatures[config.proposalThreshold - 1]?.at ?? null) : null;
  const answerBy = reachedAt === null ? null : reachedAt + config.proposalResponseSeconds * 1000;
  const commitment = commitmentFor(records, proposal.hash);
  return {
    hash: proposal.hash,
    title: proposal.record.body.title,
    text: proposal.record.body.text,
    author: proposal.author,
    authorName: nicknameOf(records, proposal.author),
    instance: proposal.instance,
    createdAt: proposal.createdAt,
    signatures: signatures.length,
    threshold: config.proposalThreshold,
    reachedAt: reachedAt === null ? null : new Date(reachedAt).toISOString(),
    answerBy: answerBy === null ? null : new Date(answerBy).toISOString(),
    signedByMe: !!viewer && signatures.some((s) => s.author === viewer),
    commitment,
    debt: debtState(commitment, answerBy, records.now()),
    owner: proposalOwner(records, proposal.instance),
    media: proposal.record.body.media ?? null,
  };
}

export { institutionIdForHash, BALLOT_PREFIX };

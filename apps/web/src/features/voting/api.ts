/**
 * Calls to the voting part of the server (`/api/voting/*`) and the shapes it
 * answers with. Taking a ballot and reading "what can I do" carry a session
 * code signed by the device key, like the rest of the demo.
 */
import { createSignedCode } from '@beroun/records';
import { RecordsApiError } from '@beroun/records/client';
import { identityStore } from '../../identity/store';

export type PollKind = 'weekly' | 'budget' | 'youthBudget' | 'regional' | 'other';

export interface PollOption {
  id: string;
  label: string;
  amount?: number;
}

export interface Tally {
  votes: number;
  options: { id: string; label: string; votes: number; points: number }[];
}

export interface Results extends Tally {
  byInstance: Record<string, Tally>;
  unverifiable: number;
}

export interface CommitmentView {
  hash: string;
  institution: string | null;
  text: string;
  status: 'planned' | 'inProgress' | 'done' | 'declined';
  dueAt: string | null;
  at: string;
}

export type DebtState = 'none' | 'open' | 'overdue' | 'fulfilled';

export interface EligibilityView {
  eligible: boolean;
  reason: string;
  instance: string | null;
  alreadyIssued: boolean;
}

export interface PollSummary {
  hash: string;
  instance: string;
  instanceName: string;
  title: string;
  question: string;
  kind: PollKind;
  mode: 'single' | 'multiple' | 'points';
  points: number | null;
  options: PollOption[];
  eligibility: {
    minTier: string;
    effectiveMinTier: string;
    instances: string[];
    ageGroups?: string[];
  };
  opensAt: string;
  closesAt: string;
  resultsAt: string | null;
  respondBy: string | null;
  institution: { id: string; name: string | null } | null;
  phase: 'upcoming' | 'open' | 'closed';
  participants: number;
  participantsByInstance: Record<string, number>;
  threshold: number;
  resultsVisible: boolean;
  resultsReason: 'threshold' | 'notYet' | null;
  results: Results | null;
  commitment: CommitmentView | null;
  debt: DebtState;
  serverTime: string;
  eligibilityForMe?: EligibilityView | null;
}

export interface VoteListEntry {
  hash: string;
  receivedAt: string;
  instance: string;
  choices: { option: string; points?: number }[];
  ballot: string;
}

export interface VotesResponse {
  visible: boolean;
  reason: 'threshold' | 'notYet' | null;
  threshold: number;
  participants: number;
  votes: VoteListEntry[] | null;
  poll?: { hash: string; options: PollOption[]; mode: PollSummary['mode'] };
  results?: Results;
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
}

export interface DebtEntry {
  kind: 'poll' | 'proposal';
  hash: string;
  title: string;
  due: string;
  state: 'open' | 'overdue' | 'fulfilled';
  commitment: CommitmentView | null;
}

export interface DebtInstitution {
  id: string;
  name: string;
  overdue: number;
  open: number;
  fulfilled: number;
  done: number;
  entries: DebtEntry[];
}

export interface VotingConfigView {
  resultsThreshold: number;
  proposalThreshold: number;
  proposalResponseSeconds: number;
  serverTime: string;
}

export async function votingCall<T>(
  method: 'GET' | 'POST',
  path: string,
  options: { body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.auth) {
    const who = await identityStore.current();
    const token = await createSignedCode('session', { identity: who.identity }, who.signer, {
      ttlSeconds: 300,
    });
    headers.Authorization = `Signed ${token}`;
  }
  const res = await fetch(`/api/voting${path}`, {
    method,
    credentials: 'same-origin',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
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

/** Who may vote, in words for people. */
export const KIND_LABELS: Record<PollKind, string> = {
  weekly: 'Otázka týdne',
  budget: 'Participativní rozpočet',
  youthBudget: 'Mládežnický rozpočet',
  regional: 'Regionální hlasování',
  other: 'Hlasování',
};

export const PHASE_LABELS = {
  upcoming: 'ještě nezačalo',
  open: 'běží',
  closed: 'skončilo',
} as const;

export const TIER_WORDS: Record<string, string> = {
  anonymous: 'anonymní identita',
  visitor: 'návštěvník',
  resident: 'bydlí v obci',
  citizen: 'občan',
};

export const AGE_LABELS: Record<string, string> = {
  under13: 'do 12 let',
  '13to15': '13 až 15 let',
  '15to18': '15 až 18 let',
  adult: 'dospělí',
};

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('cs-CZ', {
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

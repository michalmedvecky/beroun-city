import { RecordTypes } from '@beroun/records';
import { useCallback, useEffect, useRef, useState } from 'react';
import { recordsClient } from '../../records/client';
import { useIdentity } from '../../identity/useIdentity';
import {
  votingCall,
  type DebtInstitution,
  type PollSummary,
  type ProposalSummary,
  type VotingConfigView,
} from './api';

/** Types of records whose arrival changes what a screen of voting shows. */
const WATCHED = [
  RecordTypes.ballotIssuance.type,
  RecordTypes.vote.type,
  RecordTypes.poll.type,
  RecordTypes.commitment.type,
  RecordTypes.proposal.type,
  RecordTypes.proposalSignature.type,
];

/** Calls `reload` shortly after any record of voting arrives (live participants, signatures, results). */
export function useLiveReload(reload: () => void) {
  const latest = useRef(reload);
  useEffect(() => {
    latest.current = reload;
  });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = recordsClient.subscribe({ type: WATCHED }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => latest.current(), 250);
    });
    // Time passes without records: deadlines and debts change by themselves.
    const tick = setInterval(() => latest.current(), 5000);
    return () => {
      clearTimeout(timer);
      clearInterval(tick);
      stop();
    };
  }, []);
}

/** Loads on mount and whenever `deps` change, and again after any live change or `reload()`. */
function useLoaded<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const reload = useCallback(() => setRound((n) => n + 1), []);
  useEffect(() => {
    let active = true;
    load()
      .then((value) => {
        if (!active) return;
        setData(value);
        setError(null);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : 'Načtení se nepovedlo.');
      });
    return () => {
      active = false;
    };
    // `load` is a new function every render; what it depends on is listed in `deps`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, round]);
  useLiveReload(reload);
  return { data, error, reload };
}

export function usePolls(instance: string) {
  return useLoaded(
    () =>
      votingCall<{ polls: PollSummary[]; serverTime: string }>(
        'GET',
        `/polls?instance=${encodeURIComponent(instance)}`,
      ),
    [instance],
  );
}

export function usePoll(hash: string, instance: string) {
  const { identity } = useIdentity();
  return useLoaded(
    () =>
      votingCall<PollSummary>('GET', `/polls/${hash}?instance=${encodeURIComponent(instance)}`, {
        auth: !!identity,
      }),
    [hash, instance, identity],
  );
}

export function useWeekly(instance: string) {
  const { identity } = useIdentity();
  return useLoaded(async () => {
    const { poll } = await votingCall<{ poll: PollSummary | null }>(
      'GET',
      `/weekly?instance=${encodeURIComponent(instance)}`,
    );
    if (!poll || !identity) return poll;
    const detail = await votingCall<PollSummary>(
      'GET',
      `/polls/${poll.hash}?instance=${encodeURIComponent(instance)}`,
      { auth: true },
    );
    return detail;
  }, [instance, identity]);
}

export function useProposals(instance: string) {
  const { identity } = useIdentity();
  return useLoaded(
    () =>
      votingCall<{ proposals: ProposalSummary[]; threshold: number; serverTime: string }>(
        'GET',
        `/proposals?instance=${encodeURIComponent(instance)}`,
        { auth: !!identity },
      ),
    [instance, identity],
  );
}

export function useDebts(instance: string) {
  return useLoaded(
    () =>
      votingCall<{ institutions: DebtInstitution[]; serverTime: string }>(
        'GET',
        `/debts?instance=${encodeURIComponent(instance)}`,
      ),
    [instance],
  );
}

export function useVotingConfig() {
  return useLoaded(() => votingCall<VotingConfigView>('GET', '/config'), []);
}

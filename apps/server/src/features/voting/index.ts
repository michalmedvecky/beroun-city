/**
 * Server part of package 09 (rozhodování): polls, ballots with blind
 * signatures, public list of votes, results above a threshold, citizens'
 * proposals, commitments and debts. Mounted at /api/voting. See README.md.
 */
import { RecordTypes, type BodyOf, type RecordItem } from '@beroun/records';
import type { Hono } from 'hono';
import type { ServerContext } from '../registry.js';
import { readVotingConfig, type VotingConfig } from './config.js';
import { installHooks } from './hooks.js';
import { loadPoll, resultsGate, voteCountOf } from './model.js';
import { votingRoutes } from './routes.js';
import { VOTING_SCHEMA } from './store.js';
import { registerVotingConfig } from '../presentation/tunables.js';

export { readVotingConfig, DEFAULT_VOTING_CONFIG, type VotingConfig } from './config.js';
export { resultsGate, computeResults, debtState } from './model.js';

/**
 * Votes are public records, but not before the result may be shown: below the
 * threshold, and before the time of results, the server neither lists nor
 * streams them. Otherwise a list of votes would be a result with extra steps.
 */
function installVoteReadFilter(ctx: ServerContext, config: VotingConfig): void {
  const { records } = ctx;
  records.addReadFilter(RecordTypes.vote.type, (items: RecordItem[]) => {
    const visible = new Map<string, boolean>();
    return items.filter((item) => {
      const pollHash = (item.record.body as BodyOf<'vote'>).poll;
      let allowed = visible.get(pollHash);
      if (allowed === undefined) {
        const poll = loadPoll(records, pollHash);
        allowed =
          !!poll &&
          resultsGate(poll.body, voteCountOf(records, pollHash), records.now(), config).visible;
        visible.set(pollHash, allowed);
      }
      return allowed;
    });
  });
}

export function votingFeatureRoutes(
  ctx: ServerContext,
  config: VotingConfig = readVotingConfig(),
): Hono {
  ctx.records.db.db.exec(VOTING_SCHEMA);
  // The presenter may lower thresholds and speed up time while the demo runs (package 14).
  registerVotingConfig(config);
  installHooks(ctx);
  installVoteReadFilter(ctx, config);
  return votingRoutes(ctx, config);
}

/**
 * Settings of voting (package 09), all from the environment so a presentation
 * with ten people can lower the thresholds. The values that apply are shown
 * in the x-ray (`GET /api/voting/config`).
 */
export interface VotingConfig {
  /** Votes needed before a result is shown anywhere (default 20). */
  resultsThreshold: number;
  /** Public signatures after which the city must answer a proposal (default 200). */
  proposalThreshold: number;
  /** How long the city has to answer once the threshold is reached, seconds (default 30 days). */
  proposalResponseSeconds: number;
}

export const DEFAULT_VOTING_CONFIG: VotingConfig = {
  resultsThreshold: 20,
  proposalThreshold: 200,
  proposalResponseSeconds: 30 * 24 * 3600,
};

function positiveInt(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) throw new Error(`Neplatná hodnota ${name}: ${raw}`);
  return value;
}

export function readVotingConfig(env: NodeJS.ProcessEnv = process.env): VotingConfig {
  return {
    resultsThreshold: positiveInt(
      env,
      'VOTING_RESULTS_THRESHOLD',
      DEFAULT_VOTING_CONFIG.resultsThreshold,
    ),
    proposalThreshold: positiveInt(
      env,
      'PROPOSAL_SIGNATURE_THRESHOLD',
      DEFAULT_VOTING_CONFIG.proposalThreshold,
    ),
    proposalResponseSeconds: positiveInt(
      env,
      'PROPOSAL_RESPONSE_SECONDS',
      DEFAULT_VOTING_CONFIG.proposalResponseSeconds,
    ),
  };
}

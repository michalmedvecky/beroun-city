/**
 * Settings of other features that the presenter may change while the server
 * runs (lower thresholds, faster time). A feature registers its live settings
 * object here; the presenter's controls change its fields in place.
 */
import type { VotingConfig } from '../voting/config.js';

const votingConfigs = new Set<VotingConfig>();
const votingDefaults = new Map<VotingConfig, VotingConfig>();

/** Called by voting (package 09) with the settings object it reads at every request. */
export function registerVotingConfig(config: VotingConfig): void {
  votingConfigs.add(config);
  votingDefaults.set(config, { ...config });
}

/** Low thresholds for a room of ten people, or back to the values from the environment. */
export function setLowThresholds(low: boolean): void {
  for (const config of votingConfigs) {
    const defaults = votingDefaults.get(config) ?? config;
    config.resultsThreshold = low
      ? Math.min(3, defaults.resultsThreshold)
      : defaults.resultsThreshold;
    config.proposalThreshold = low
      ? Math.min(3, defaults.proposalThreshold)
      : defaults.proposalThreshold;
  }
}

/** Faster time: the city must answer a proposal within a minute instead of a month. */
export function setFastTime(fast: boolean): void {
  for (const config of votingConfigs) {
    const defaults = votingDefaults.get(config) ?? config;
    config.proposalResponseSeconds = fast
      ? Math.min(60, defaults.proposalResponseSeconds)
      : defaults.proposalResponseSeconds;
  }
}

export function currentVotingConfig(): VotingConfig | null {
  return votingConfigs.values().next().value ?? null;
}

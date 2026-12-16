/**
 * One API client and one spending cap for the whole server, shared by
 * Medvěd (assistant) and the moderator.
 */
import type { RecordService } from '../../records/index.js';
import { createOpenAiClient, type AiClient } from './ai.js';
import { Budget } from './budget.js';
import { readAiConfig, type AiConfig } from './config.js';

export interface AiServices {
  config: AiConfig;
  client: AiClient | null;
  budget: Budget;
}

const shared = new WeakMap<RecordService, AiServices>();

/** The services of this record service; created on first use from the environment. */
export function aiServices(
  records: RecordService,
  env: NodeJS.ProcessEnv = process.env,
): AiServices {
  let services = shared.get(records);
  if (!services) {
    const config = readAiConfig(env);
    services = {
      config,
      client: createOpenAiClient(config, env),
      budget: new Budget(records.db, config, records.now),
    };
    shared.set(records, services);
  }
  return services;
}

/** For tests: use these services (a fake client) for this record service. */
export function setAiServices(
  records: RecordService,
  config: AiConfig,
  client: AiClient | null,
): AiServices {
  const services = { config, client, budget: new Budget(records.db, config, records.now) };
  shared.set(records, services);
  return services;
}

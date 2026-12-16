/**
 * Keys of instances and agents. They come from environment variables
 * (INSTANCE_KEY_BEROUN, AGENT_KEY_MODERATOR, …: 32-byte seed in base64url).
 *
 * When a variable is missing, the key is generated. With a data directory it is
 * kept in `data/keys.json` (not in git, readable only by the owner), so that it
 * survives restarts on a developer's machine. Without one it lives only in memory.
 * In the demo the city's root key is one key in one variable; in production it
 * would be split between keyholders (docs/04-duvera-a-sprava.md).
 */
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  AGENT_ROLES,
  generateSeed,
  signerFromSeed,
  type AgentRole,
  type Signer,
} from '@beroun/records';
import { keyEnvName, type RecordsConfig } from '../config.js';

export interface ServiceKeys {
  instances: Map<string, Signer>;
  agents: Map<AgentRole, Signer>;
  /** Names of keys that were generated instead of read from the environment. */
  generated: string[];
}

export async function loadServiceKeys(config: RecordsConfig): Promise<ServiceKeys> {
  const file = config.dataDir ? join(config.dataDir, 'keys.json') : null;
  const stored: Record<string, string> =
    file && existsSync(file)
      ? (JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>)
      : {};
  let changed = false;
  const generated: string[] = [];

  async function load(name: string): Promise<Signer> {
    const fromEnv = config.keySeeds[name];
    if (fromEnv) return signerFromSeed(fromEnv);
    if (!stored[name]) {
      stored[name] = generateSeed();
      changed = true;
    }
    generated.push(name);
    return signerFromSeed(stored[name]);
  }

  const instances = new Map<string, Signer>();
  for (const instance of config.instances) {
    instances.set(instance.id, await load(keyEnvName('instance', instance.id)));
  }
  const agents = new Map<AgentRole, Signer>();
  for (const role of AGENT_ROLES) agents.set(role, await load(keyEnvName('agent', role)));

  if (file && changed) {
    mkdirSync(config.dataDir as string, { recursive: true });
    writeFileSync(file, `${JSON.stringify(stored, null, 2)}\n`, { mode: 0o600 });
    chmodSync(file, 0o600);
  }
  return { instances, agents, generated };
}

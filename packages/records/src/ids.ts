/**
 * Identifiers of identities, instances, agents and institutions, and identity tiers.
 *
 * All identifiers are DIDs (`did:…`), so they fit AT Protocol later. The demo
 * uses its own method `did:demo:…`, which is not registered anywhere: in
 * production it would be `did:plc` or `did:web`. Device keys are `did:key`,
 * which is a real standard.
 */
import type { DidKey } from './keys.js';
import { sha256Hex } from './keys.js';

/** Identity tiers, lowest first. See docs/02-identita.md. */
export const TIERS = ['anonymous', 'visitor', 'resident', 'citizen'] as const;
export type Tier = (typeof TIERS)[number];

export const TIER_LABELS: Record<Tier, string> = {
  anonymous: 'anonymní',
  visitor: 'návštěvník',
  resident: 'bydlí v Berouně',
  citizen: 'občan',
};

export function tierRank(tier: Tier): number {
  return TIERS.indexOf(tier);
}

export function tierAtLeast(tier: Tier, minimum: Tier): boolean {
  return tierRank(tier) >= tierRank(minimum);
}

export function isTier(value: unknown): value is Tier {
  return TIERS.includes(value as Tier);
}

/** Agents with their own keys. Each may write only its own record types. */
export const AGENT_ROLES = ['moderator', 'connector', 'assistant', 'issuer', 'operator'] as const;
export type AgentRole = (typeof AGENT_ROLES)[number];

export const AGENT_LABELS: Record<AgentRole, string> = {
  moderator: 'moderátor',
  connector: 'konektor',
  assistant: 'Medvěd (asistent)',
  issuer: 'vydavatel hlasovacích lístků',
  operator: 'provozovatel',
};

/** Member roles in an institution (docs/02-identita.md). `removed` ends membership. */
export const MEMBER_ROLES = ['admin', 'member', 'readonly', 'removed'] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

const DEMO_PREFIX = 'did:demo:';

/** Identity id of a person, derived from the first device key (genesis key). */
export async function identityIdForKey(key: DidKey | string): Promise<string> {
  return `${DEMO_PREFIX}${(await sha256Hex(key)).slice(0, 32)}`;
}

/** DID of an instance, e.g. `did:demo:instance:beroun`. Its key is the root key. */
export function instanceDid(instanceId: string): string {
  return `${DEMO_PREFIX}instance:${instanceId}`;
}

export function instanceIdFromDid(did: string): string | null {
  const prefix = `${DEMO_PREFIX}instance:`;
  return did.startsWith(prefix) ? did.slice(prefix.length) : null;
}

/** DID of an agent, e.g. `did:demo:agent:moderator`. Agents are shared by instances. */
export function agentDid(role: AgentRole): string {
  return `${DEMO_PREFIX}agent:${role}`;
}

export function agentRoleFromDid(did: string): AgentRole | null {
  const prefix = `${DEMO_PREFIX}agent:`;
  if (!did.startsWith(prefix)) return null;
  const role = did.slice(prefix.length);
  return (AGENT_ROLES as readonly string[]).includes(role) ? (role as AgentRole) : null;
}

/** Identity id of an institution: derived from the hash of its founding record. */
export function institutionIdForHash(recordHash: string): string {
  return `${DEMO_PREFIX}org:${recordHash.slice(0, 32)}`;
}

export function isInstitutionId(did: string): boolean {
  return did.startsWith(`${DEMO_PREFIX}org:`);
}

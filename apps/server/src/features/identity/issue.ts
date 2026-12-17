/**
 * What the verification service of an instance does: issues credentials,
 * founds institutions and makes recognitions. Everything is signed with the
 * key of the instance, so it is a real record that the server then checks.
 */
import {
  institutionIdForHash,
  TIER_LABELS,
  tierAtLeast,
  type BodyOf,
  type Tier,
} from '@beroun/records';
import type { RecordService } from '../../records/index.js';
import { forbidden } from './http.js';
import { institutionsOf, latestCredential, type InstitutionView } from './state.js';

/** Which tiers each verification method may give. The person picks one at the end (naoko). */
export const METHOD_TIERS: Record<'bank' | 'stateId' | 'office' | 'parent', readonly Tier[]> = {
  bank: ['visitor', 'citizen'],
  stateId: ['visitor', 'citizen'],
  office: ['resident', 'citizen'],
  parent: ['visitor', 'resident', 'citizen'],
};

export interface IssueInput {
  instance: string;
  subject: string;
  tier: Tier;
  ageGroup?: BodyOf<'credential'>['ageGroup'];
  guardian?: string;
  method: NonNullable<BodyOf<'credential'>['method']>;
}

/** Issues a credential. Children's credentials are private: only child and parent read them. */
export async function issueCredential(service: RecordService, input: IssueInput) {
  const body: BodyOf<'credential'> = {
    subject: input.subject,
    tier: input.tier,
    ...(input.ageGroup ? { ageGroup: input.ageGroup } : {}),
    ...(input.guardian ? { guardian: input.guardian } : {}),
    method: input.method,
  };
  return service.signAs({ instance: input.instance }, 'credential', body, {
    instance: input.instance,
    expiresAt: null,
    ...(input.guardian
      ? { visibility: 'private' as const, audience: [input.subject, input.guardian] }
      : {}),
  });
}

/** Issues a credential unless the latest one is already the same. */
export async function ensureCredential(service: RecordService, input: IssueInput) {
  const current = latestCredential(service, input.subject, input.instance);
  if (
    current &&
    current.tier === input.tier &&
    current.guardian === input.guardian &&
    current.ageGroup === input.ageGroup
  ) {
    return current.hash;
  }
  return (await issueCredential(service, input)).hash;
}

/** Foundings in progress, so two requests at once (two phones picking the coach) found one institution. */
const founding = new WeakMap<RecordService, Map<string, Promise<InstitutionView>>>();

/** Finds an institution by name in an instance, or founds it with the key of the instance. */
export async function findOrFoundInstitution(
  service: RecordService,
  instance: string,
  body: BodyOf<'institution'>,
): Promise<InstitutionView> {
  const existing = institutionsOf(service, instance).find((i) => i.body.name === body.name);
  if (existing) return existing;
  const key = `${instance}\n${body.name}`;
  let inProgress = founding.get(service);
  if (!inProgress) founding.set(service, (inProgress = new Map()));
  const pending = inProgress.get(key);
  if (pending) return pending;
  const run = foundInstitution(service, instance, body).finally(() => inProgress.delete(key));
  inProgress.set(key, run);
  return run;
}

async function foundInstitution(
  service: RecordService,
  instance: string,
  body: BodyOf<'institution'>,
): Promise<InstitutionView> {
  const founded = await service.signAs({ instance }, 'institution', body, {
    instance,
    expiresAt: null,
  });
  return {
    id: institutionIdForHash(founded.hash),
    hash: founded.hash,
    instance,
    body,
  };
}

/** Appoints a member (the instance does it for the first admin and for personas). */
export async function ensureMember(
  service: RecordService,
  instance: string,
  institution: string,
  member: string,
  role: 'admin' | 'member' | 'readonly',
  title?: string,
) {
  if (service.memberRole(institution, member) === role) return;
  await service.signAs(
    { instance },
    'membership',
    { institution, member, role, ...(title ? { title } : {}) },
    { instance, expiresAt: null },
  );
}

/**
 * Federation of the two demo instances: they recognise each other for identity
 * and witnessing. Idempotent. A citizen of one is then a visitor in the other.
 */
export async function ensureFederation(service: RecordService): Promise<void> {
  const ids = service.config.instances.map((i) => i.id);
  for (const from of ids) {
    for (const to of ids) {
      if (from === to) continue;
      const known = service.recognitions(from).find((r) => r.instance === to);
      if (known?.scopes.includes('identity')) continue;
      await service.signAs(
        { instance: from },
        'recognition',
        { instance: to, scopes: ['identity', 'witness'] },
        { instance: from, expiresAt: null },
      );
    }
  }
}

export function requireTierAtLeast(
  service: RecordService,
  identity: string,
  instance: string,
  minimum: Tier,
  what: string,
): void {
  const { tier } = service.effectiveTier(identity, instance);
  if (!tierAtLeast(tier, minimum)) {
    throw forbidden(
      `${what}: potřebuješ stupeň „${TIER_LABELS[minimum]}“, teď máš „${TIER_LABELS[tier]}“.`,
    );
  }
}

import type { Tier } from '@beroun/records';
import { personSeed, type AgeGroup, type InstanceId, type PersonaId } from './people.js';
import type { World } from './world.js';

/**
 * What other packages and the interface need to know about the fictional world.
 * Everything listed here is made up. Written to `data/seed/manifest.json`.
 */
export interface SeedManifest {
  version: 1;
  generatedAt: string;
  note: string;
  instances: { id: string; name: string }[];
  identities: {
    id: string;
    slug: string;
    instance: InstanceId;
    nickname: string;
    tier: Tier;
    ageGroup: AgeGroup;
    persona?: PersonaId;
    guardian?: string;
    /** Seed of the device key: public on purpose, only for personas of the role switcher. */
    deviceKeySeed?: string;
    deviceKey: string;
  }[];
  institutions: {
    id: string;
    slug: string;
    instance: InstanceId;
    name: string;
    kind: string;
    /** True when the whole institution is made up. Real institutions have made-up people. */
    fictional: boolean;
  }[];
  stats: Record<string, number>;
}

export function buildManifest(w: World): SeedManifest {
  return {
    version: 1,
    generatedAt: new Date(w.t0).toISOString(),
    note: 'Všichni lidé a všechno, co vytvořili, jsou smyšlení. Instituce s fictional=false mají skutečný název, ale smyšlené členy.',
    instances: w.service.config.instances.map((i) => ({ id: i.id, name: i.name })),
    identities: [...w.actors.values()].map((a) => ({
      id: a.id,
      slug: a.spec.slug,
      instance: a.spec.instance,
      nickname: a.spec.nickname,
      tier: a.spec.tier,
      ageGroup: a.spec.ageGroup,
      ...(a.spec.persona
        ? { persona: a.spec.persona, deviceKeySeed: personSeed(a.spec.slug) }
        : {}),
      ...(a.spec.guardian ? { guardian: w.actor(a.spec.guardian).id } : {}),
      deviceKey: a.signer.key,
    })),
    institutions: [...w.orgs.values()].map((o) => ({
      id: o.id,
      slug: o.spec.slug,
      instance: o.spec.instance,
      name: o.spec.name,
      kind: o.spec.kind,
      fictional: o.spec.fictional,
    })),
    stats: Object.fromEntries([...w.counts.entries()].sort()),
  };
}

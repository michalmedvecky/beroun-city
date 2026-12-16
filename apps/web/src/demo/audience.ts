/** Identity tiers from docs/slovnicek.md. Package 03 makes them real. */
export const TIERS = ['anonymous', 'visitor', 'resident', 'citizen'] as const;
export type Tier = (typeof TIERS)[number];

export const TIER_LABELS: Record<Tier, string> = {
  anonymous: 'anonymní',
  visitor: 'návštěvník',
  resident: 'bydlí v Berouně',
  citizen: 'občan',
};

/** Who may use a feature: everybody, or only some tiers. */
export type Audience = 'everyone' | { tiers: readonly Tier[] };

export function isAvailableTo(audience: Audience, tier: Tier): boolean {
  return audience === 'everyone' || audience.tiers.includes(tier);
}

export function describeAudience(audience: Audience): string {
  return audience === 'everyone'
    ? 'všichni'
    : audience.tiers.map((tier) => TIER_LABELS[tier]).join(', ');
}

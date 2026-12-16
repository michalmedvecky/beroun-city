import type { BodyOf } from '@beroun/records';

export type DefectKind = BodyOf<'defect'>['kind'];
export type DefectState = BodyOf<'defectStatus'>['status'];

export const KINDS: readonly { id: DefectKind; label: string; icon: string }[] = [
  { id: 'road', label: 'Silnice, chodník', icon: '🕳️' },
  { id: 'light', label: 'Světlo', icon: '💡' },
  { id: 'waste', label: 'Odpad, koš', icon: '🗑️' },
  { id: 'greenery', label: 'Zeleň', icon: '🌳' },
  { id: 'playground', label: 'Hřiště', icon: '🛝' },
  { id: 'vandalism', label: 'Vandalismus', icon: '🎨' },
  { id: 'other', label: 'Něco jiného', icon: '❓' },
];

export function kindLabel(kind: string): string {
  return KINDS.find((k) => k.id === kind)?.label ?? 'Závada';
}

export const STATE_LABELS: Record<DefectState, string> = {
  reported: 'nahlášeno',
  accepted: 'převzato',
  resolved: 'vyřešeno',
};

/** Husovo náměstí, where the map opens when nothing else is known (microdegrees). */
export const TOWN_CENTER = { lat: 49_963_900, lon: 14_072_000 };

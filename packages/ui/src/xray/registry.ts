import type { XRayDescription } from './types';

const descriptions = new Map<string, XRayDescription>();

const TEXT_FIELDS = [
  'id',
  'title',
  'owner',
  'summary',
  'records',
  'signer',
  'storage',
  'audience',
] as const;

/** Returns what is missing in a description. An empty list means it is complete. */
export function validateXRay(description: XRayDescription): string[] {
  const problems: string[] = [];
  for (const field of TEXT_FIELDS) {
    if (!description[field]?.trim()) problems.push(`chybí ${field}`);
  }
  if (description.real.length === 0 && description.simulated.length === 0) {
    problems.push('chybí, co je skutečné a co naoko');
  }
  for (const line of [...description.real, ...description.simulated]) {
    if (!line.trim()) problems.push('prázdný řádek ve skutečném nebo naoko');
  }
  return problems;
}

/**
 * Registers an x-ray description and returns it. Throws when the description
 * is incomplete: a feature without an honest x-ray is not done.
 */
export function defineXRay(description: XRayDescription): XRayDescription {
  const problems = validateXRay(description);
  if (problems.length > 0) {
    throw new Error(`Rentgen „${description.id}“ není úplný: ${problems.join(', ')}`);
  }
  const existing = descriptions.get(description.id);
  if (existing && existing !== description) {
    throw new Error(`Rentgen „${description.id}“ už je zaregistrovaný.`);
  }
  descriptions.set(description.id, description);
  return description;
}

/** All registered descriptions, sorted by id. For the x-ray overview (package 14). */
export function listXRayDescriptions(): XRayDescription[] {
  return [...descriptions.values()].sort((a, b) => a.id.localeCompare(b.id));
}

/** For tests only. */
export function clearXRayRegistry(): void {
  descriptions.clear();
}

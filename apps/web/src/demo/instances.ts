export interface InstanceInfo {
  id: string;
  name: string;
  note: string;
}

/** The two demo instances. Only client state for now; package 02 adds the real ones. */
export const INSTANCES = [
  { id: 'beroun', name: 'Beroun', note: 'hlavní instance dema' },
  { id: 'kralovy-dvur', name: 'Králův Dvůr', note: 'malá sousední instance, ukázková' },
] as const satisfies readonly InstanceInfo[];

export type InstanceId = (typeof INSTANCES)[number]['id'];

export function isInstanceId(value: unknown): value is InstanceId {
  return INSTANCES.some((instance) => instance.id === value);
}

export function instanceById(id: InstanceId): InstanceInfo {
  return INSTANCES.find((instance) => instance.id === id) ?? INSTANCES[0];
}

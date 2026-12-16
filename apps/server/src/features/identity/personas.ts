/**
 * The characters of the role switcher. Each one is a real identity with its
 * own key (made in the browser on first use). The server gives it the tier and
 * membership of the character on request: the demo's way of "being verified".
 */
import type { BodyOf, Tier } from '@beroun/records';

export interface PersonaDefinition {
  id: string;
  tier: Tier;
  ageGroup: NonNullable<BodyOf<'credential'>['ageGroup']>;
  method: NonNullable<BodyOf<'credential'>['method']>;
  /** Character whose account this one is a child of. */
  guardianPersona?: string;
  institution?: {
    body: BodyOf<'institution'>;
    role: 'admin' | 'member';
    title: string;
  };
}

export const PERSONAS: readonly PersonaDefinition[] = [
  {
    id: 'teenager',
    tier: 'citizen',
    ageGroup: '15to18',
    method: 'parent',
    guardianPersona: 'parent',
  },
  { id: 'parent', tier: 'citizen', ageGroup: 'adult', method: 'bank' },
  { id: 'senior', tier: 'citizen', ageGroup: 'adult', method: 'stateId' },
  { id: 'tourist', tier: 'visitor', ageGroup: 'adult', method: 'bank' },
  {
    id: 'clerk',
    tier: 'citizen',
    ageGroup: 'adult',
    method: 'office',
    institution: {
      body: {
        name: 'Odbor dopravy',
        kind: 'department',
        description: 'Silnice, parkování, MHD. Ukázkový odbor v neoficiálním demu.',
      },
      role: 'member',
      title: 'referentka',
    },
  },
  {
    id: 'coach',
    tier: 'citizen',
    ageGroup: 'adult',
    method: 'bank',
    institution: {
      body: {
        name: 'Oddíl mladých fotbalistů (ukázkový)',
        kind: 'club',
        description: 'Smyšlený oddíl pro ukázku trenérů a rodičů.',
      },
      role: 'admin',
      title: 'trenér',
    },
  },
  {
    id: 'business',
    tier: 'resident',
    ageGroup: 'adult',
    method: 'office',
    institution: {
      body: {
        name: 'Pekárna U Brány (ukázková)',
        kind: 'business',
        description: 'Smyšlená pekárna pro ukázku podniků.',
      },
      role: 'admin',
      title: 'majitel',
    },
  },
];

export function personaById(id: string): PersonaDefinition | undefined {
  return PERSONAS.find((persona) => persona.id === id);
}

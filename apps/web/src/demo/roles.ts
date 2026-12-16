/**
 * Characters of the role switcher (docs/08-demo.md, zadání 03).
 *
 * A character is a real identity with its own key, made in this browser on
 * first use. The server gives it the tier and membership listed in
 * apps/server/src/features/identity/personas.ts; the ids must match.
 */
export interface RoleOption {
  id: string;
  label: string;
  icon: string;
  /** Public nickname of the character. Made up. */
  nickname?: string;
  /** One line for people: who this is. */
  about?: string;
  /** Character that is the parent of this one (a child account). */
  guardianRole?: string;
}

/** The user's own identity, never lost by switching roles. */
export const OWN_ROLE: RoleOption = {
  id: 'own',
  label: 'Já',
  icon: '🙂',
  about: 'Tvoje vlastní identita z tohohle zařízení.',
};

export const PLACEHOLDER_ROLES: readonly RoleOption[] = [
  {
    id: 'teenager',
    label: 'Teenager',
    icon: '🛹',
    nickname: 'Vojta ze skateparku',
    about: 'Dětský účet. Rodič mu hlídá feed a kámoše.',
    guardianRole: 'parent',
  },
  {
    id: 'parent',
    label: 'Rodič',
    icon: '👪',
    nickname: 'Maminka Hana',
    about: 'Občanka, rodič teenagera.',
  },
  {
    id: 'senior',
    label: 'Senior',
    icon: '🧓',
    nickname: 'Pan Karel z Plzeňky',
    about: 'Občan ověřený státní identitou.',
  },
  {
    id: 'tourist',
    label: 'Turista',
    icon: '🎒',
    nickname: 'Turistka Anna',
    about: 'Návštěvnice, bydlí jinde.',
  },
  {
    id: 'clerk',
    label: 'Úřednice',
    icon: '🗂️',
    nickname: 'Úřednice Marie',
    about: 'Členka Odboru dopravy, smí potvrzovat lidi na přepážce.',
  },
  {
    id: 'coach',
    label: 'Trenér',
    icon: '⚽',
    nickname: 'Trenér Honza',
    about: 'Správce oddílu mladých fotbalistů.',
  },
  {
    id: 'business',
    label: 'Podnikatel',
    icon: '🏪',
    nickname: 'Pekař Tomáš',
    about: 'Bydlí v Berouně bez trvalého pobytu, vede pekárnu.',
  },
];

export const ALL_ROLES: readonly RoleOption[] = [OWN_ROLE, ...PLACEHOLDER_ROLES];

export function roleById(id: string): RoleOption {
  return ALL_ROLES.find((role) => role.id === id) ?? OWN_ROLE;
}

/**
 * Roles for the role switcher.
 *
 * PLACEHOLDER: package 03 (identita) delivers real characters with their own
 * identities and keys. Until then a role is only a label kept in client state.
 */
export interface RoleOption {
  id: string;
  label: string;
  icon: string;
}

/** The user's own identity, never lost by switching roles. */
export const OWN_ROLE: RoleOption = { id: 'own', label: 'Já', icon: '🙂' };

export const PLACEHOLDER_ROLES: readonly RoleOption[] = [
  { id: 'teenager', label: 'Teenager', icon: '🛹' },
  { id: 'parent', label: 'Rodič', icon: '👪' },
  { id: 'senior', label: 'Senior', icon: '🧓' },
  { id: 'tourist', label: 'Turista', icon: '🎒' },
  { id: 'clerk', label: 'Úřednice', icon: '🗂️' },
  { id: 'coach', label: 'Trenér', icon: '⚽' },
  { id: 'business', label: 'Podnikatel', icon: '🏪' },
];

export const ALL_ROLES: readonly RoleOption[] = [OWN_ROLE, ...PLACEHOLDER_ROLES];

export function roleById(id: string): RoleOption {
  return ALL_ROLES.find((role) => role.id === id) ?? OWN_ROLE;
}

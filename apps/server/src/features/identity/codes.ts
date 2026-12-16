/**
 * Kinds of signed codes used by the identity feature (see
 * packages/records/src/codes.ts). The web client builds the same kinds in
 * apps/web/src/identity/codes.ts.
 */
export const CODE_KINDS = {
  /** A person shows it to become a friend (or to be added to an institution). */
  friend: 'friend',
  /** A person shows it at the counter to be verified by an official. */
  verifyOffice: 'verify-office',
  /** A child shows it to the parent who confirms the account. */
  verifyParent: 'verify-parent',
  /** A new device shows it to be added to an identity. Signed by the new key. */
  deviceLink: 'device-link',
  /** A new device after a lost phone. Signed by the new key. */
  recovery: 'recovery',
} as const;

export interface PersonCodeData {
  identity: string;
  nickname?: string;
}
export interface VerifyCodeData extends PersonCodeData {
  instance: string;
}
export interface DeviceLinkData {
  label?: string;
}
export interface RecoveryCodeData extends VerifyCodeData {
  label?: string;
}

import { RecordsClient } from '@beroun/records/client';
import { identityStore } from '../identity/store';

/**
 * The identity that signs in this browser: the user's own, or the character
 * chosen in the role switcher. Package 03 (identita) implements it in
 * `identity/store.ts`.
 */
export function currentIdentity() {
  return identityStore.current();
}

/**
 * Kept for the records hook. Identities are registered in the main instance
 * (tiers are per instance and come from the server), so nothing depends on it.
 */
export function setIdentityInstance(instance: string) {
  void instance;
}

/** The one records client of the web app. */
export const recordsClient = new RecordsClient({ identity: currentIdentity });

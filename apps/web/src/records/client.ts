import {
  RecordsClient,
  loadOrCreateDeviceKey,
  saveDeviceKey,
  toClientIdentity,
  type ClientIdentity,
} from '@beroun/records/client';

/**
 * The device identity of this browser.
 *
 * PLACEHOLDER for package 03: creates a device key and an anonymous identity
 * record on first use. Roles, profile and recovery come from package 03, which
 * replaces `currentIdentity` (one function, everything else stays).
 */
let pending: Promise<ClientIdentity> | null = null;

async function ensureDeviceIdentity(instance: string): Promise<ClientIdentity> {
  const stored = await loadOrCreateDeviceKey();
  const who = await toClientIdentity(stored);
  if (!stored.registered) {
    const bare = new RecordsClient({ identity: async () => who });
    await bare.create('identity', { nickname: `Host ${stored.identity.slice(-4)}` }, { instance });
    await saveDeviceKey({ ...stored, registered: true });
  }
  return who;
}

let currentInstance = 'beroun';

/** The instance new identities are registered in. Set by the records hook. */
export function setIdentityInstance(instance: string) {
  currentInstance = instance;
}

export function currentIdentity(): Promise<ClientIdentity> {
  pending ??= ensureDeviceIdentity(currentInstance).catch((error: unknown) => {
    pending = null;
    throw error;
  });
  return pending;
}

/** The one records client of the web app. */
export const recordsClient = new RecordsClient({ identity: currentIdentity });

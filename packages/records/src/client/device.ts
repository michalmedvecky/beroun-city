/**
 * The device key in the browser: generated once, not extractable, kept in IndexedDB.
 *
 * PLACEHOLDER for package 03 (identita): this only creates the key and the
 * anonymous identity record, so that the records client can sign. Profile,
 * roles, recovery and second devices belong to package 03, which builds on
 * `loadDeviceKey` / `saveDeviceKey` or replaces this module.
 */
import { identityIdForKey } from '../ids.js';
import { generateDeviceKey, signerFromKeyPair, type DeviceKeyPair, type Signer } from '../keys.js';
import type { ClientIdentity } from './client.js';

const DB_NAME = 'beroun-records';
const STORE = 'keys';
const DEVICE_SLOT = 'device';

export interface StoredDeviceKey {
  pair: DeviceKeyPair;
  identity: string;
  /** True once the identity record has been accepted by the server. */
  registered: boolean;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB nejde otevřít.'));
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = run(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('IndexedDB selhala.'));
    });
  } finally {
    db.close();
  }
}

export function loadDeviceKey(slot = DEVICE_SLOT): Promise<StoredDeviceKey | undefined> {
  return withStore(
    'readonly',
    (store) => store.get(slot) as IDBRequest<StoredDeviceKey | undefined>,
  );
}

export async function saveDeviceKey(value: StoredDeviceKey, slot = DEVICE_SLOT): Promise<void> {
  await withStore('readwrite', (store) => store.put(value, slot));
}

/** Loads the device key, or creates a new non-extractable one with its identity id. */
export async function loadOrCreateDeviceKey(slot = DEVICE_SLOT): Promise<StoredDeviceKey> {
  const existing = await loadDeviceKey(slot);
  if (existing) return existing;
  const pair = await generateDeviceKey();
  const signer = await signerFromKeyPair(pair);
  const created: StoredDeviceKey = {
    pair,
    identity: await identityIdForKey(signer.key),
    registered: false,
  };
  await saveDeviceKey(created, slot);
  return created;
}

export async function toClientIdentity(
  stored: StoredDeviceKey,
): Promise<ClientIdentity & { signer: Signer }> {
  return { identity: stored.identity, signer: await signerFromKeyPair(stored.pair) };
}

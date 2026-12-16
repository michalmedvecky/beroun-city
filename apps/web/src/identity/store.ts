/**
 * The identity of this browser: which key signs, who that is, and what the
 * server knows about it (tier, memberships, keys).
 *
 * There is one device identity ("own") and the characters of the role switcher
 * (teenager, parent, ...). Each lives in its own slot of the key store in
 * IndexedDB, so switching a role never loses the user's own identity.
 */
import { identityIdForKey, RecordTypes, type IdentityInfo } from '@beroun/records';
import {
  RecordsApiError,
  RecordsClient,
  loadDeviceKey,
  loadOrCreateDeviceKey,
  saveDeviceKey,
  toClientIdentity,
  type ClientIdentity,
  type StoredDeviceKey,
} from '@beroun/records/client';
import { generateDeviceKey, signerFromKeyPair } from '@beroun/records';
import { roleById, OWN_ROLE } from '../demo/roles';
import type { Tier } from '../demo/audience';
import { identityCall } from './api';
import { settlePersona } from '../features/presentation/settle';

/** Identities and their profiles live in the main instance; tiers are per instance. */
export const HOME_INSTANCE = 'beroun';
export const OWN_SLOT = 'device';
export const PENDING_SLOT = 'pending';

export function slotOf(roleId: string): string {
  return roleId === OWN_ROLE.id ? OWN_SLOT : `persona:${roleId}`;
}

export type IdentityStatus = 'loading' | 'ready' | 'locked' | 'error';

export interface CredentialSummary {
  tier: Tier;
  ageGroup?: string;
  guardian?: string;
  method?: string;
}

export interface IdentitySnapshot {
  roleId: string;
  status: IdentityStatus;
  identity: string | null;
  nickname: string | null;
  info: IdentityInfo | null;
  /** Latest credential per instance that the identity can read (children: with the guardian). */
  credentials: Record<string, CredentialSummary>;
  error: string | null;
  /** Set once when an expired anonymous identity was replaced by a new one. */
  expiredNotice: boolean;
  /** Increases at every change that other hooks may want to react to. */
  version: number;
}

const EMPTY: IdentitySnapshot = {
  roleId: OWN_ROLE.id,
  status: 'loading',
  identity: null,
  nickname: null,
  info: null,
  credentials: {},
  error: null,
  expiredNotice: false,
  version: 0,
};

/** Reads without an identity (public data). */
const plain = new RecordsClient();

async function fetchInfo(identity: string): Promise<IdentityInfo | null> {
  try {
    return await plain.identityInfo(identity);
  } catch (error) {
    if (error instanceof RecordsApiError && error.status === 404) return null;
    throw error;
  }
}

function clientOf(who: ClientIdentity): RecordsClient {
  return new RecordsClient({ identity: async () => who });
}

/** A new key in a slot, replacing whatever is there. */
export async function resetSlot(slot: string): Promise<StoredDeviceKey> {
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

/**
 * Makes the identity of a slot ready: key, identity record on the server and,
 * for a character, its tier and membership. Safe to call again; after a reset of
 * the demo data it registers everything anew.
 */
export async function prepareSlot(slot: string, roleId: string): Promise<ClientIdentity> {
  const role = roleById(roleId);
  let stored = await loadOrCreateDeviceKey(slot);
  let who = await toClientIdentity(stored);
  const info = await fetchInfo(who.identity);
  if (!info) {
    const genesis = await identityIdForKey(who.signer.key);
    if (genesis !== stored.identity) {
      // The server forgot an identity that was linked to this key (demo reset).
      stored = await resetSlot(slot);
      who = await toClientIdentity(stored);
    }
    const nickname = role.nickname ?? `Host ${who.identity.slice(-4)}`;
    await clientOf(who).create('identity', { nickname }, { instance: HOME_INSTANCE });
    await saveDeviceKey({ ...stored, registered: true }, slot);
  }
  if (role.id !== OWN_ROLE.id) {
    let guardian: string | undefined;
    if (role.guardianRole) {
      guardian = (await prepareSlot(slotOf(role.guardianRole), role.guardianRole)).identity;
    }
    await identityCall(who, 'POST', '/personas/setup', { persona: role.id, guardian });
    // Friends and a welcome from the fictional world, in the background (package 14).
    void settlePersona(who, role.id, HOME_INSTANCE).catch(() => undefined);
  }
  return who;
}

class IdentityStore {
  private snapshot: IdentitySnapshot = EMPTY;
  private readonly listeners = new Set<() => void>();
  private roleId = OWN_ROLE.id;
  private activation: Promise<ClientIdentity> | null = null;
  private generation = 0;
  private stopLive: (() => void) | null = null;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): IdentitySnapshot => this.snapshot;

  private update(patch: Partial<IdentitySnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch, version: this.snapshot.version + 1 };
    for (const listener of this.listeners) listener();
  }

  /** Switches to a role (or `own`) and makes its identity ready. */
  setRole(roleId: string): Promise<ClientIdentity> {
    const id = roleById(roleId).id;
    if (this.activation && id === this.roleId) return this.activation;
    this.roleId = id;
    const generation = ++this.generation;
    this.stopLive?.();
    this.stopLive = null;
    this.update({
      ...EMPTY,
      roleId: id,
      expiredNotice: this.snapshot.expiredNotice,
      version: this.snapshot.version,
    });
    const activation = this.activate(id, generation);
    this.activation = activation;
    activation.catch(() => undefined);
    return activation;
  }

  /** The identity that signs now. Used by the records client. */
  current(): Promise<ClientIdentity> {
    return this.activation ?? this.setRole(this.roleId);
  }

  private async activate(roleId: string, generation: number): Promise<ClientIdentity> {
    try {
      const who = await prepareSlot(slotOf(roleId), roleId);
      if (generation === this.generation) {
        await this.load(who, roleId, generation);
        this.watch(who, generation);
      }
      return who;
    } catch (error) {
      if (generation === this.generation) {
        this.activation = null;
        this.update({
          status: 'error',
          error: error instanceof Error ? error.message : 'Identitu se nepodařilo připravit.',
        });
      }
      throw error;
    }
  }

  private async load(who: ClientIdentity, roleId: string, generation: number) {
    const info = await fetchInfo(who.identity);
    if (generation !== this.generation) return;
    const reader = clientOf(who);
    const own = info?.keys.find((k) => k.key === who.signer.key);
    const locked = !!own?.revokedAt;
    const credentials: Record<string, CredentialSummary> = {};
    let nickname: string | null = null;
    try {
      const profile = await reader.query({
        type: RecordTypes.identity.type,
        author: who.identity,
        limit: 1,
      });
      nickname =
        (profile.items[0]?.record.body as { nickname?: string } | undefined)?.nickname ?? null;
      const found = await reader.query({
        type: RecordTypes.credential.type,
        subject: who.identity,
        limit: 20,
      });
      for (const item of found.items) {
        if (credentials[item.instance]) continue;
        const body = item.record.body as CredentialSummary & { subject: string };
        credentials[item.instance] = {
          tier: body.tier,
          ageGroup: body.ageGroup,
          guardian: body.guardian,
          method: body.method,
        };
      }
    } catch {
      // Reading the profile is a bonus; the tier comes from the identity info.
    }
    await identityCall(who, 'POST', '/seen').catch(() => undefined);
    this.update({
      status: locked ? 'locked' : 'ready',
      identity: who.identity,
      nickname,
      info,
      credentials,
      error: null,
    });
    if (locked && roleId === OWN_ROLE.id) void this.replaceExpired(who, generation);
  }

  /** An anonymous identity that expired gets a new key: the person is somebody right away. */
  private async replaceExpired(who: ClientIdentity, generation: number) {
    const revocations = await clientOf(who)
      .query({ type: RecordTypes.keyRevocation.type, subject: who.identity, limit: 20 })
      .catch(() => null);
    const expired = revocations?.items.some(
      (item) =>
        item.record.author.startsWith('did:demo:instance:') &&
        (item.record.body as { key?: string; reason?: string }).key === who.signer.key &&
        (item.record.body as { reason?: string }).reason === 'other',
    );
    if (!expired || generation !== this.generation) return;
    await resetSlot(OWN_SLOT);
    this.snapshot = { ...this.snapshot, expiredNotice: true };
    this.activation = null;
    this.generation++;
    await this.setRole(this.roleId).catch(() => undefined);
  }

  private watch(who: ClientIdentity, generation: number) {
    const types = [
      RecordTypes.credential.type,
      RecordTypes.membership.type,
      RecordTypes.deviceKey.type,
      RecordTypes.keyRevocation.type,
      RecordTypes.recognition.type,
    ];
    this.stopLive = clientOf(who).subscribe({ type: types, private: true }, (item) => {
      const body = item.record.body as Record<string, unknown>;
      const about = [body.subject, body.member, body.identity];
      if (item.record.$type === RecordTypes.recognition.type || about.includes(who.identity)) {
        void this.refresh();
      }
    });
    if (generation !== this.generation) this.stopLive();
  }

  /** Reads the identity from the server again, e.g. after verification. */
  async refresh(): Promise<void> {
    const generation = this.generation;
    const who = await this.activation?.catch(() => null);
    if (!who || generation !== this.generation) return;
    await this.load(who, this.roleId, generation);
  }

  /** Makes the key in the pending slot the key of this device (after linking or recovery). */
  async adoptPending(identity: string): Promise<void> {
    const pending = await loadDeviceKey(PENDING_SLOT);
    if (!pending) throw new Error('Nový klíč tohohle zařízení se ztratil.');
    await saveDeviceKey({ ...pending, identity, registered: true }, OWN_SLOT);
    this.roleId = OWN_ROLE.id;
    this.activation = null;
    this.generation++;
    this.stopLive?.();
    this.stopLive = null;
    await this.setRole(OWN_ROLE.id);
  }

  clearExpiredNotice() {
    this.update({ expiredNotice: false });
  }

  /** Throws away this device's own key and starts again as a new anonymous identity. */
  async restartOwn(): Promise<void> {
    await resetSlot(OWN_SLOT);
    this.activation = null;
    this.generation++;
    await this.setRole(OWN_ROLE.id);
  }
}

export const identityStore = new IdentityStore();

/** The tier of the snapshot in an instance, anonymous when unknown. */
export function tierIn(snapshot: IdentitySnapshot, instance: string): Tier {
  return (snapshot.info?.tiers[instance]?.tier as Tier | undefined) ?? 'anonymous';
}

/**
 * Helpers for tests of the record service and of feature packages:
 * an in-memory service with a controllable clock, and people with device keys.
 */
import {
  createRecord,
  createSignedCode,
  generateDeviceKey,
  identityIdForKey,
  institutionIdForHash,
  signerFromKeyPair,
  type BodyOf,
  type RecordTypeKey,
  type Signer,
  type Tier,
  type Visibility,
} from '@beroun/records';
import { memoryRecordsConfig, type RecordsConfig } from '../config.js';
import { openRecordService } from './index.js';
import type { RecordService } from './service.js';

export interface TestClock {
  now: () => number;
  advance: (ms: number) => void;
}

export function testClock(start = Date.parse('2026-12-16T10:00:00.000Z')): TestClock {
  let current = start;
  return { now: () => current, advance: (ms) => (current += ms) };
}

export async function testService(overrides: Partial<RecordsConfig> = {}, clock = testClock()) {
  const service = await openRecordService(memoryRecordsConfig(overrides), { now: clock.now });
  return { service, clock };
}

export interface TestPerson {
  identity: string;
  signer: Signer;
  /** Signs a record of this person (or for an institution with `actingFor`). */
  sign<K extends RecordTypeKey>(
    typeKey: K,
    body: BodyOf<K>,
    options?: {
      instance?: string;
      actingFor?: string;
      visibility?: Visibility;
      audience?: string[];
      expiresAt?: string | null;
    },
  ): ReturnType<typeof createRecord<K>>;
  /** `Signed <code>` for the Authorization header. */
  auth(ttlSeconds?: number): Promise<string>;
}

/** A person with a new device key and an accepted identity record. */
export async function testPerson(service: RecordService, nickname = 'Test'): Promise<TestPerson> {
  const signer = await signerFromKeyPair(await generateDeviceKey());
  const identity = await identityIdForKey(signer.key);
  const person: TestPerson = {
    identity,
    signer,
    sign: (typeKey, body, options = {}) =>
      createRecord(typeKey, body, {
        instance: 'beroun',
        ...options,
        author: identity,
        signer,
        now: new Date(service.now()),
      }),
    auth: async (ttlSeconds = 300) =>
      `Signed ${await createSignedCode('session', { identity }, signer, { ttlSeconds, now: new Date(service.now()) })}`,
  };
  await service.ingest(await person.sign('identity', { nickname }));
  return person;
}

/** The instance confirms a tier (what verification would do). */
export async function grantTier(
  service: RecordService,
  identity: string,
  tier: Tier,
  instance = 'beroun',
) {
  return service.signAs(
    { instance },
    'credential',
    { subject: identity, tier },
    { instance, expiresAt: null },
  );
}

/** Founds an institution and makes `admin` its admin. Returns its id. */
export async function testInstitution(
  service: RecordService,
  admin: string,
  body: BodyOf<'institution'> = { name: 'Odbor dopravy', kind: 'department' },
  instance = 'beroun',
) {
  const founded = await service.signAs({ instance }, 'institution', body, {
    instance,
    expiresAt: null,
  });
  const id = institutionIdForHash(founded.hash);
  await service.signAs(
    { instance },
    'membership',
    { institution: id, member: admin, role: 'admin' },
    { instance, expiresAt: null },
  );
  return id;
}

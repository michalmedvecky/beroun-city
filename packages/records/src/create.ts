/**
 * Building and signing a record in one call, with defaults from the type.
 */
import type { RecordTypeDefinition, Visibility } from './define.js';
import { defaultExpiry, signRecord, type SignedRecord, type UnsignedRecord } from './envelope.js';
import type { Signer } from './keys.js';
import { RecordTypes, type BodyOf, type RecordTypeKey } from './registry.js';

export interface CreateRecordOptions {
  instance: string;
  /** Author identity. For instance, agent and selfKey records see ids.ts. */
  author: string;
  signer: Signer;
  actingFor?: string;
  /** Default: the first visibility the type allows. */
  visibility?: Visibility;
  audience?: string[];
  /** Default: the type's default expiry. Pass null only where allowed. */
  expiresAt?: string | null;
  /** Creation time. Default now. */
  now?: Date;
}

/** Builds the envelope without signing. */
export function buildRecord<K extends RecordTypeKey>(
  typeKey: K,
  body: BodyOf<K>,
  options: Omit<CreateRecordOptions, 'signer'> & { deviceKey: Signer['key'] },
): UnsignedRecord<(typeof RecordTypes)[K]['type'], BodyOf<K>> {
  const definition = RecordTypes[typeKey] as RecordTypeDefinition;
  const createdAt = options.now ?? new Date();
  const unsigned: UnsignedRecord<(typeof RecordTypes)[K]['type'], BodyOf<K>> = {
    $type: definition.type as (typeof RecordTypes)[K]['type'],
    instance: options.instance,
    author: options.author,
    deviceKey: options.deviceKey,
    createdAt: createdAt.toISOString(),
    expiresAt:
      options.expiresAt !== undefined
        ? options.expiresAt
        : defaultExpiry(definition, body, createdAt),
    visibility: options.visibility ?? definition.visibility[0],
    body,
  };
  if (options.actingFor) unsigned.actingFor = options.actingFor;
  if (options.audience) unsigned.audience = options.audience;
  return unsigned;
}

/** Builds and signs a record. `createRecord('post', { text: 'Ahoj' }, { … })`. */
export async function createRecord<K extends RecordTypeKey>(
  typeKey: K,
  body: BodyOf<K>,
  options: CreateRecordOptions,
): Promise<SignedRecord<(typeof RecordTypes)[K]['type'], BodyOf<K>>> {
  const { signer, ...rest } = options;
  return signRecord(buildRecord(typeKey, body, { ...rest, deviceKey: signer.key }), signer);
}

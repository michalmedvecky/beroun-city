/**
 * The record envelope: what every record carries, how it is signed, verified and
 * hashed, and the checks that need nothing but the record itself.
 *
 * Checks that need state (is the key valid, what tier has the author, limits)
 * are done by the server on ingest.
 */
import { canonicalize, CanonicalError } from './canonical.js';
import {
  VISIBILITIES,
  type AuthorKind,
  type RecordTypeDefinition,
  type Visibility,
} from './define.js';
import { fromBase64Url, toBase64Url, utf8 } from './encoding.js';
import { agentRoleFromDid, instanceDid } from './ids.js';
import { isDidKey, sha256Hex, verifySignature, type DidKey, type Signer } from './keys.js';
import { getRecordType, type BodyOf, type RecordTypeKey, type RecordTypes } from './registry.js';
import { isDatetime, isDid, validate, type ValidationIssue } from './schema.js';

/** A signed record. Use `RecordOf<'post'>` for a typed one. */
export interface SignedRecord<T extends string = string, B = unknown> {
  /** Type name (NSID), e.g. `city.beroun.feed.post`. */
  $type: T;
  /** Instance the record belongs to, e.g. `beroun`. */
  instance: string;
  /** Identity of the author (`did:demo:…`), the instance, an agent, or the key itself. */
  author: string;
  /** Public key that signed the record (`did:key:…`). */
  deviceKey: DidKey;
  /** Institution the author writes for, when they write as its member. */
  actingFor?: string;
  /** When the device created the record. A claim of the device; validity starts at the checkpoint. */
  createdAt: string;
  /** When the record stops being shown. Null only for permanent and archived city records. */
  expiresAt: string | null;
  visibility: Visibility;
  /** Who may read a non-public record besides the author: identities or institutions. */
  audience?: string[];
  body: B;
  /** Ed25519 signature of the canonical form of everything above, base64url. */
  sig: string;
}

/** A signed record of a known type, typed by its short name: `RecordOf<'post'>`. */
export type RecordOf<K extends RecordTypeKey> = SignedRecord<
  (typeof RecordTypes)[K]['type'],
  BodyOf<K>
>;

export type UnsignedRecord<T extends string = string, B = unknown> = Omit<
  SignedRecord<T, B>,
  'sig'
>;

/** Largest canonical record in bytes. */
export const MAX_RECORD_BYTES = 256 * 1024;
/** How far in the future createdAt may be, to tolerate clock skew. */
export const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;
const EXPIRY_SLACK_MS = 5 * 60 * 1000;
const INSTANCE_ID = /^[a-z0-9][a-z0-9-]{0,62}$/;
const NSID = /^[a-z]+(\.[a-z0-9-]+)+\.[a-zA-Z][a-zA-Z0-9]*$/;
const ENVELOPE_KEYS = new Set([
  '$type',
  'instance',
  'author',
  'deviceKey',
  'actingFor',
  'createdAt',
  'expiresAt',
  'visibility',
  'audience',
  'body',
  'sig',
]);

/** The exact bytes that are signed: canonical form without `sig`. */
export function signingBytes(record: UnsignedRecord | SignedRecord): Uint8Array {
  const unsigned: Record<string, unknown> = { ...record };
  delete unsigned.sig;
  return utf8(canonicalize(unsigned));
}

export async function signRecord<T extends string, B>(
  unsigned: UnsignedRecord<T, B>,
  signer: Signer,
): Promise<SignedRecord<T, B>> {
  if (unsigned.deviceKey !== signer.key) {
    throw new Error('deviceKey v záznamu neodpovídá klíči, který podepisuje.');
  }
  const sig = toBase64Url(await signer.sign(signingBytes(unsigned)));
  return { ...unsigned, sig };
}

/** True when `sig` is a valid signature of the record by `deviceKey`. */
export async function verifyRecordSignature(record: SignedRecord): Promise<boolean> {
  if (typeof record.sig !== 'string') return false;
  let signature: Uint8Array;
  let bytes: Uint8Array;
  try {
    signature = fromBase64Url(record.sig);
    bytes = signingBytes(record);
  } catch {
    return false;
  }
  if (signature.length !== 64) return false;
  return verifySignature(record.deviceKey, bytes, signature);
}

/**
 * Hash of a signed record: SHA-256 of its canonical form including `sig`, hex.
 * This is the record's address.
 */
export function recordHash(record: SignedRecord): Promise<string> {
  return sha256Hex(canonicalize(record));
}

/** Who wrote the record, judged from the envelope alone. The server verifies it. */
export function authorKind(
  record: Pick<SignedRecord, 'author' | 'deviceKey' | 'instance' | 'actingFor'>,
): AuthorKind {
  if (record.author === instanceDid(record.instance)) return 'instance';
  if (agentRoleFromDid(record.author)) return 'agent';
  if (record.author === record.deviceKey) return 'selfKey';
  if (record.actingFor) return 'institution';
  return 'person';
}

/** Default expiry of a type for a body, as an ISO string, or null. */
export function defaultExpiry(
  definition: RecordTypeDefinition,
  body: unknown,
  createdAt: Date,
): string | null {
  const policy = definition.expiry.default;
  if (policy === null) return null;
  if (typeof policy === 'number')
    return new Date(createdAt.getTime() + policy * 1000).toISOString();
  const date = policy(body, createdAt);
  return date ? date.toISOString() : null;
}

export function mayArchive(
  definition: RecordTypeDefinition,
  record: Pick<SignedRecord, 'visibility'>,
  kind: AuthorKind,
): boolean {
  return (
    definition.expiry.cityArchive !== false &&
    record.visibility === 'public' &&
    (kind === 'instance' || kind === 'institution')
  );
}

export class RecordError extends Error {
  constructor(
    /** Stable code for programs, e.g. `invalid_signature`. */
    readonly code: RecordErrorCode,
    /** Czech message for people. */
    message: string,
    readonly issues: ValidationIssue[] = [],
    /** HTTP status the server answers with. */
    readonly status = 400,
  ) {
    super(message);
    this.name = 'RecordError';
  }
}

export type RecordErrorCode =
  | 'malformed'
  | 'unknown_type'
  | 'invalid_schema'
  | 'invalid_signature'
  | 'too_large'
  | 'expired'
  | 'unknown_instance'
  | 'unknown_key'
  | 'revoked_key'
  | 'forbidden'
  | 'rate_limited'
  | 'duplicate'
  | 'missing_file';

export interface CheckOptions {
  /** Current time in ms, for expiry and clock skew. Default Date.now(). */
  now?: number;
}

/**
 * Everything that can be checked from the record alone: shape, known type, body
 * schema, visibility, expiry rules and the signature. Throws `RecordError`.
 * Returns the type definition and every `media` object found in the body.
 */
export async function checkRecord(
  input: unknown,
  options: CheckOptions = {},
): Promise<{ record: SignedRecord; definition: RecordTypeDefinition; media: unknown[] }> {
  const now = options.now ?? Date.now();
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new RecordError('malformed', 'Záznam musí být objekt JSON.');
  }
  const raw = input as Record<string, unknown>;
  const issues: ValidationIssue[] = [];
  const need = (ok: boolean, path: string, message: string) => {
    if (!ok) issues.push({ path, message });
  };

  for (const key of Object.keys(raw)) need(ENVELOPE_KEYS.has(key), key, 'tohle pole obálka nezná');
  need(
    typeof raw.$type === 'string' && NSID.test(raw.$type),
    '$type',
    'čekám typ ve tvaru obrácené domény',
  );
  need(
    typeof raw.instance === 'string' && INSTANCE_ID.test(raw.instance),
    'instance',
    'čekám id instance',
  );
  need(isDid(raw.author), 'author', 'čekám identifikátor autora did:…');
  need(isDidKey(raw.deviceKey), 'deviceKey', 'čekám klíč Ed25519 ve tvaru did:key:z…');
  need(
    raw.actingFor === undefined || isDid(raw.actingFor),
    'actingFor',
    'čekám identifikátor instituce',
  );
  need(isDatetime(raw.createdAt), 'createdAt', 'čekám čas ISO 8601');
  need(
    raw.expiresAt === null || isDatetime(raw.expiresAt),
    'expiresAt',
    'čekám čas ISO 8601 nebo null',
  );
  need(
    VISIBILITIES.includes(raw.visibility as Visibility),
    'visibility',
    `povolené: ${VISIBILITIES.join(', ')}`,
  );
  need(
    raw.audience === undefined ||
      (Array.isArray(raw.audience) && raw.audience.length <= 256 && raw.audience.every(isDid)),
    'audience',
    'čekám pole identifikátorů (nejvýš 256)',
  );
  need(
    typeof raw.body === 'object' && raw.body !== null && !Array.isArray(raw.body),
    'body',
    'čekám objekt',
  );
  need(
    typeof raw.sig === 'string' && /^[A-Za-z0-9_-]{86}$/.test(raw.sig),
    'sig',
    'čekám podpis Ed25519 v base64url',
  );
  if (issues.length) throw new RecordError('malformed', 'Obálka záznamu není v pořádku.', issues);

  const record = raw as unknown as SignedRecord;
  let size: number;
  try {
    size = utf8(canonicalize(record)).length;
  } catch (error) {
    const path = error instanceof CanonicalError ? error.path : '';
    throw new RecordError('malformed', 'Záznam obsahuje hodnotu, kterou nejde podepsat.', [
      { path, message: error instanceof Error ? error.message : String(error) },
    ]);
  }
  if (size > MAX_RECORD_BYTES) {
    throw new RecordError(
      'too_large',
      `Záznam je moc velký (nejvýš ${MAX_RECORD_BYTES / 1024} kB).`,
      [],
      413,
    );
  }

  const definition = getRecordType(record.$type);
  if (!definition) {
    throw new RecordError('unknown_type', `Neznámý typ záznamu: ${record.$type}.`);
  }

  const result = validate(definition.body, record.body, 'body');
  issues.push(...result.issues);
  if (!definition.visibility.includes(record.visibility)) {
    issues.push({
      path: 'visibility',
      message: `${definition.title}: povolená viditelnost je ${definition.visibility.join(', ')}`,
    });
  }
  if (record.visibility === 'public' && record.audience) {
    issues.push({ path: 'audience', message: 'veřejný záznam nemá okruh čtenářů' });
  }
  if (!issues.length && definition.check) {
    issues.push(...definition.check({ body: record.body, visibility: record.visibility }));
  }
  if (issues.length) {
    throw new RecordError(
      'invalid_schema',
      `Záznam typu ${definition.title} neodpovídá schématu.`,
      issues,
    );
  }

  const created = Date.parse(record.createdAt);
  if (created > now + MAX_CLOCK_SKEW_MS) {
    throw new RecordError(
      'malformed',
      'Čas vytvoření je v budoucnosti. Zkontroluj hodiny v zařízení.',
      [{ path: 'createdAt', message: 'v budoucnosti' }],
    );
  }
  const kind = authorKind(record);
  if (record.expiresAt === null) {
    if (definition.expiry.default !== null && !mayArchive(definition, record, kind)) {
      throw new RecordError('invalid_schema', `${definition.title} musí mít expiraci.`, [
        { path: 'expiresAt', message: 'chybí' },
      ]);
    }
  } else {
    const expires = Date.parse(record.expiresAt);
    if (expires <= created) {
      throw new RecordError('invalid_schema', 'Expirace musí být po vytvoření.', [
        { path: 'expiresAt', message: 'před vytvořením' },
      ]);
    }
    const max = definition.expiry.max;
    if (
      max !== null &&
      !mayArchive(definition, record, kind) &&
      expires - created > max * 1000 + EXPIRY_SLACK_MS
    ) {
      throw new RecordError(
        'invalid_schema',
        `${definition.title} smí platit nejvýš ${formatSeconds(max)}.`,
        [{ path: 'expiresAt', message: 'moc pozdě' }],
      );
    }
    if (expires <= now) {
      throw new RecordError('expired', 'Záznam už expiroval.', [], 400);
    }
  }

  if (!(await verifyRecordSignature(record))) {
    throw new RecordError(
      'invalid_signature',
      'Podpis záznamu nesedí. Záznam někdo změnil, nebo ho nepodepsal uvedený klíč.',
      [],
      400,
    );
  }
  return { record, definition, media: result.refs.get('media') ?? [] };
}

export function formatSeconds(seconds: number): string {
  const days = seconds / 86_400;
  if (days >= 1 && Number.isInteger(days))
    return days === 1 ? '1 den' : days < 5 ? `${days} dny` : `${days} dní`;
  const hours = seconds / 3600;
  if (hours >= 1 && Number.isInteger(hours))
    return hours === 1 ? '1 hodinu' : hours < 5 ? `${hours} hodiny` : `${hours} hodin`;
  return `${seconds} s`;
}

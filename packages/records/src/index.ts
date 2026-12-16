/**
 * @beroun/records: the contract of the platform.
 *
 * Record envelope, schemas of all types, canonical form, Ed25519 signatures,
 * hashes, signed codes and the AT Protocol lexicon export. The same code runs
 * in the browser and on the server. The HTTP client is in `@beroun/records/client`.
 * Czech overview for other packages: README.md and TYPES.md.
 */
export * from './community.js';
export { canonicalize, CanonicalError } from './canonical.js';
export {
  COARSE_LAT_STEP,
  COARSE_LON_STEP,
  distanceMeters,
  fromPoint,
  isCoarseArea,
  toCoarseArea,
  toPoint,
  type Media,
  type Point,
  type Source,
  type TimeRange,
} from './common.js';
export { createRecord, buildRecord, type CreateRecordOptions } from './create.js';
export {
  DAY,
  HOUR,
  MINUTE,
  VISIBILITIES,
  VISIBILITY_LABELS,
  defineRecordType,
  type AuthorKind,
  type ExpiryPolicy,
  type RecordTypeDefinition,
  type Visibility,
  type WriterRule,
} from './define.js';
export { fromBase64Url, toBase64Url, toHex, utf8 } from './encoding.js';
export {
  MAX_CLOCK_SKEW_MS,
  MAX_RECORD_BYTES,
  RecordError,
  authorKind,
  checkRecord,
  defaultExpiry,
  formatSeconds,
  mayArchive,
  recordHash,
  signRecord,
  signingBytes,
  verifyRecordSignature,
  type CheckOptions,
  type RecordOf,
  type RecordErrorCode,
  type SignedRecord,
  type UnsignedRecord,
} from './envelope.js';
export {
  AGENT_LABELS,
  AGENT_ROLES,
  MEMBER_ROLES,
  TIERS,
  TIER_LABELS,
  agentDid,
  agentRoleFromDid,
  identityIdForKey,
  instanceDid,
  instanceIdFromDid,
  institutionIdForHash,
  isInstitutionId,
  isTier,
  tierAtLeast,
  tierRank,
  type AgentRole,
  type MemberRole,
  type Tier,
} from './ids.js';
export {
  didKeyToPublicKey,
  generateDeviceKey,
  generateSeed,
  isDidKey,
  publicKeyToDidKey,
  sha256Hex,
  signerFromKeyPair,
  signerFromSeed,
  supportsEd25519,
  verifySignature,
  type DeviceKeyPair,
  type DidKey,
  type Signer,
} from './keys.js';
export {
  CodeError,
  createSignedCode,
  verifySignedCode,
  type SignedCodePayload,
  type VerifiedCode,
} from './codes.js';
export { allLexicons, sharedDefsLexicon, toLexicon, DEFS_NSID } from './lexicon.js';
export {
  RecordTypes,
  allRecordTypes,
  getRecordType,
  type BodyOf,
  type BodyOfType,
  type RecordTypeKey,
  type RecordTypeName,
} from './registry.js';
export {
  isDatetime,
  isDid,
  isHash,
  s,
  validate,
  type Infer,
  type Schema,
  type SchemaDef,
  type ValidationIssue,
  type ValidationResult,
} from './schema.js';
export type {
  AgentInfo,
  ApiErrorBody,
  CheckpointInfo,
  FileInfo,
  IdentityInfo,
  InstanceInfo,
  QueryResult,
  RecordItem,
  RecordQuery,
  RecordStatus,
  RecordTombstone,
  StreamMessage,
} from './api.js';

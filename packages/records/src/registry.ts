/**
 * The list of all record types. Adding a type means adding it here.
 */
import type { RecordTypeDefinition } from './define.js';
import * as content from './types/content.js';
import * as identity from './types/identity.js';
import * as market from './types/market.js';
import * as services from './types/services.js';
import * as wallet from './types/wallet.js';

/** Every record type, keyed by short name. `RecordTypes.post.type === 'city.beroun.feed.post'`. */
export const RecordTypes = {
  identity: identity.identity,
  deviceKey: identity.deviceKey,
  keyRevocation: identity.keyRevocation,
  credential: identity.credential,
  friendship: identity.friendship,
  guardianSettings: identity.guardianSettings,
  institution: identity.institution,
  membership: identity.membership,
  delegation: identity.delegation,
  recognition: identity.recognition,
  checkpoint: identity.checkpoint,

  post: content.post,
  story: content.story,
  reaction: content.reaction,
  recipe: content.recipe,
  label: content.label,
  appeal: content.appeal,
  takedown: content.takedown,
  retraction: content.retraction,

  offer: services.offer,
  exchange: services.exchange,
  permit: services.permit,
  reservation: services.reservation,

  messageEnvelope: services.messageEnvelope,
  case: services.caseRecord,
  question: services.question,
  answer: services.answer,

  poll: services.poll,
  ballotIssuance: services.ballotIssuance,
  vote: services.vote,
  proposal: services.proposal,
  proposalSignature: services.proposalSignature,
  commitment: services.commitment,

  event: services.event,
  attendance: services.attendance,
  club: services.club,
  enrollment: services.enrollment,
  volunteerShift: services.volunteerShift,
  hoursConfirmation: services.hoursConfirmation,
  rewardRedemption: services.rewardRedemption,
  challenge: services.challenge,
  badge: services.badge,

  defect: content.defect,
  defectStatus: content.defectStatus,
  alert: content.alert,
  place: content.place,
  imported: content.imported,

  note: content.note,

  parkingTicket: wallet.parkingTicket,
  feePayment: wallet.feePayment,
  walletCard: wallet.walletCard,

  usage: market.usage,
  marketReport: market.marketReport,
} as const;

export type RecordTypeKey = keyof typeof RecordTypes;
type Definitions = typeof RecordTypes;

/** NSID of every type, e.g. `'city.beroun.feed.post'`. */
export type RecordTypeName = Definitions[RecordTypeKey]['type'];

/** Body type by short name: `BodyOf<'post'>`. */
export type BodyOf<K extends RecordTypeKey> =
  Definitions[K] extends RecordTypeDefinition<infer B> ? B : never;

/** Body type by NSID: `BodyOfType<'city.beroun.feed.post'>`. */
export type BodyOfType<T extends string> = {
  [K in RecordTypeKey]: Definitions[K]['type'] extends T ? BodyOf<K> : never;
}[RecordTypeKey];

const byName = new Map<string, RecordTypeDefinition>(
  Object.values(RecordTypes).map((definition) => [
    definition.type,
    definition as RecordTypeDefinition,
  ]),
);

export function allRecordTypes(): RecordTypeDefinition[] {
  return [...byName.values()];
}

/** Definition of a type by its NSID, or undefined for an unknown type. */
export function getRecordType(type: string): RecordTypeDefinition | undefined {
  return byName.get(type);
}

/**
 * What the virtual charger checks before it lets the current flow. It is the
 * real check of a signed permit, done in the browser of the charger screen:
 *
 * 1. the code is signed by a key of the permit holder and is fresh,
 * 2. the permit record exists, its signature is valid and the owner of this
 *    charger signed it,
 * 3. it is for this charger and this holder,
 * 4. now is inside its time window,
 * 5. it was not used yet.
 *
 * Every refusal says why, in Czech, so the screen can show it.
 */
import {
  verifyRecordSignature,
  type BodyOf,
  type IdentityInfo,
  type RecordItem,
  type RecordTombstone,
  type SignedRecord,
} from '@beroun/records';
import { checkPermitCode } from './codes';
import { formatRange } from './domain';

export interface ChargerDeps {
  lookup: (identity: string) => Promise<IdentityInfo>;
  getRecord: (hash: string) => Promise<RecordItem | RecordTombstone>;
  /** Status of the latest usage record of a permit, or null when unused. */
  usageStatus: (permit: string) => Promise<string | null>;
}

export interface ChargerTarget {
  offer: string;
  owner: string;
}

export interface PermitAccepted {
  permitHash: string;
  holder: string;
  window: { from: string; to: string };
  rules?: string;
}

export const EARLY_MS = 2 * 60_000;

export async function checkPermitForCharger(
  code: string,
  target: ChargerTarget,
  deps: ChargerDeps,
  now = Date.now(),
): Promise<PermitAccepted> {
  const checked = await checkPermitCode(code, deps.lookup, now);
  const { permit, offer, holder } = checked.data;

  if (offer !== target.offer) {
    throw new Error('Tahle povolenka je na jinou nabíječku.');
  }

  let found: RecordItem | RecordTombstone;
  try {
    found = await deps.getRecord(permit);
  } catch {
    throw new Error(
      'Povolenku se nepodařilo najít. Možná neexistuje, nebo ji nabíječka nesmí číst.',
    );
  }
  if (!('record' in found)) {
    throw new Error('Povolenka už neplatí: vypršela nebo ji majitel stáhl.');
  }
  const record = found.record as SignedRecord<string, BodyOf<'permit'>>;
  if (record.$type !== 'city.beroun.market.permit') {
    throw new Error('Tohle není povolenka.');
  }
  if (!(await verifyRecordSignature(record))) {
    throw new Error('Podpis povolenky nesedí. Povolenka je podvržená nebo poškozená.');
  }
  if (record.author !== target.owner) {
    throw new Error('Povolenku nepodepsal majitel téhle nabíječky.');
  }
  const ownerKeys = await deps.lookup(target.owner);
  const signedWith = ownerKeys.keys.find((k) => k.key === record.deviceKey);
  if (!signedWith || signedWith.revokedAt) {
    throw new Error('Povolenku podepsal klíč, který majiteli nepatří nebo je zamčený.');
  }
  if (record.body.offer !== target.offer) {
    throw new Error('Tahle povolenka je na jinou nabíječku.');
  }
  if (record.body.holder !== holder) {
    throw new Error('Povolenka patří někomu jinému, než kdo ukazuje kód.');
  }
  const from = Date.parse(record.body.window.from);
  const to = Date.parse(record.body.window.to);
  if (now < from - EARLY_MS) {
    throw new Error(`Povolenka ještě neplatí. Platí ${formatRange(record.body.window)}.`);
  }
  if (now > to) {
    throw new Error(`Povolence skončila platnost. Platila ${formatRange(record.body.window)}.`);
  }
  if (await deps.usageStatus(permit)) {
    throw new Error('Tahle povolenka už byla použitá.');
  }
  return {
    permitHash: permit,
    holder,
    window: record.body.window,
    ...(record.body.rules ? { rules: record.body.rules } : {}),
  };
}

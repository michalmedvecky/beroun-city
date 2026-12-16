/**
 * The operator's delegation (pověření provozovatele, docs/04-duvera-a-sprava.md).
 *
 * Each instance signs a delegation for the operator key (agent role `operator`).
 * Revoking it is a real signed record: the instance retracts its delegation.
 * While an instance has no valid delegation, the server refuses every record
 * from clients into that instance. Reads keep working. A new delegation
 * (signed by the instance key again) lets writes through again.
 */
import {
  RecordError,
  RecordTypes,
  agentDid,
  instanceDid,
  type BodyOf,
  type SignedRecord,
} from '@beroun/records';
import type { RecordService } from '../../records/index.js';

const DAY_MS = 86_400_000;
export const OPERATOR_DID = agentDid('operator');

export interface DelegationView {
  hash: string;
  createdAt: string;
  validUntil: string;
  key: string;
  signature: string;
  signedBy: string;
}

export interface OperatorStatus {
  instance: string;
  active: boolean;
  delegation: DelegationView | null;
  /** The latest revoked delegation and the signed revocation (retraction). */
  revoked: { hash: string; revokedAt: string; revocation: string | null } | null;
}

interface Row {
  hash: string;
  status: string;
  json: string | null;
  hidden_at: number | null;
  hidden_by: string | null;
}

function delegationRows(records: RecordService, instance: string): Row[] {
  return records.db.all<Row>(
    `SELECT hash, status, json, hidden_at, hidden_by FROM records
      WHERE type = :type AND author = :author AND subject = :agent AND instance = :instance
      ORDER BY seq DESC LIMIT 20`,
    {
      type: RecordTypes.delegation.type,
      author: instanceDid(instance),
      agent: OPERATOR_DID,
      instance,
    },
  );
}

export function operatorStatus(records: RecordService, instance: string): OperatorStatus {
  const rows = delegationRows(records, instance);
  const now = records.now();
  let delegation: DelegationView | null = null;
  let revoked: OperatorStatus['revoked'] = null;
  for (const row of rows) {
    if (!row.json) continue;
    const record = JSON.parse(row.json) as SignedRecord<string, BodyOf<'delegation'>>;
    if (row.status === 'active' && !delegation && Date.parse(record.body.validUntil) > now) {
      delegation = {
        hash: row.hash,
        createdAt: record.createdAt,
        validUntil: record.body.validUntil,
        key: record.body.key,
        signature: record.sig,
        signedBy: record.deviceKey,
      };
    }
    if (row.status !== 'active' && !revoked) {
      revoked = {
        hash: row.hash,
        revokedAt: new Date(row.hidden_at ?? now).toISOString(),
        revocation: row.hidden_by,
      };
    }
  }
  return { instance, active: !!delegation, delegation, revoked };
}

/** The instance retracts every valid operator delegation it signed. */
export async function revokeOperator(records: RecordService, instance: string): Promise<number> {
  const rows = delegationRows(records, instance).filter((row) => row.status === 'active');
  for (const row of rows) {
    await records.signAs(
      { instance },
      'retraction',
      { subject: row.hash },
      { instance, expiresAt: null },
    );
  }
  return rows.length;
}

/** The instance signs a new 90-day delegation for the operator key. */
export async function renewOperator(records: RecordService, instance: string): Promise<void> {
  if (operatorStatus(records, instance).active) return;
  await records.signAs(
    { instance },
    'delegation',
    {
      agent: OPERATOR_DID,
      role: 'operator',
      key: records.agentSigner('operator').key,
      validUntil: new Date(records.now() + 90 * DAY_MS).toISOString(),
    },
    { instance, expiresAt: null },
  );
}

/**
 * Refuses records from clients into an instance whose operator has no valid
 * delegation. Records written by the server itself (`internal`) still pass:
 * the delegation and its revocation are such records.
 */
export function installOperatorGate(records: RecordService, resetting: () => boolean): void {
  for (const definition of Object.values(RecordTypes)) {
    records.addIngestHook(definition.type, ({ record, internal }) => {
      if (internal) return;
      if (resetting()) {
        throw new RecordError(
          'forbidden',
          'Demo se právě vrací do výchozího stavu. Za pár vteřin to půjde znovu.',
          [],
          503,
        );
      }
      if (operatorStatus(records, record.instance).active) return;
      throw new RecordError(
        'forbidden',
        `${records.instanceName(record.instance)} teď nemá provozovatele s platným pověřením. Číst jde dál, zapisovat ne, dokud město nevydá nové pověření.`,
        [],
        503,
      );
    });
  }
}

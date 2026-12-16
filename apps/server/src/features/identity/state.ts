/**
 * Reading identity state from the records: latest credential, friends,
 * institutions and members. All of it is derived from signed records.
 */
import {
  instanceDid,
  institutionIdForHash,
  RecordTypes,
  type BodyOf,
  type SignedRecord,
  type Tier,
} from '@beroun/records';
import type { RecordService } from '../../records/index.js';

export interface CredentialView {
  tier: Tier;
  ageGroup?: string;
  guardian?: string;
  method?: string;
  hash: string;
}

/** The latest credential that `instance` issued for `identity`, or null. */
export function latestCredential(
  service: RecordService,
  identity: string,
  instance: string,
): CredentialView | null {
  const row = service.db.get<{ json: string; hash: string }>(
    `SELECT json, hash FROM records WHERE type = :type AND subject = :subject AND author = :author
       AND status = 'active' AND json IS NOT NULL ORDER BY seq DESC LIMIT 1`,
    {
      type: RecordTypes.credential.type,
      subject: identity,
      author: instanceDid(instance),
    },
  );
  if (!row) return null;
  const { body } = JSON.parse(row.json) as SignedRecord<string, BodyOf<'credential'>>;
  return {
    tier: body.tier,
    ...(body.ageGroup ? { ageGroup: body.ageGroup } : {}),
    ...(body.guardian ? { guardian: body.guardian } : {}),
    ...(body.method ? { method: body.method } : {}),
    hash: row.hash,
  };
}

/** The guardian (parent) of a child account in an instance, or null. */
export function guardianOf(service: RecordService, child: string, instance: string): string | null {
  return latestCredential(service, child, instance)?.guardian ?? null;
}

/** Children that have `guardian` as their parent in an instance (latest credential decides). */
export function childrenOf(service: RecordService, guardian: string, instance: string): string[] {
  const rows = service.db.all<{ subject: string; json: string }>(
    `SELECT subject, json FROM records WHERE type = :type AND author = :author
       AND status = 'active' AND json IS NOT NULL ORDER BY seq DESC`,
    { type: RecordTypes.credential.type, author: instanceDid(instance) },
  );
  const seen = new Set<string>();
  const children: string[] = [];
  for (const row of rows) {
    if (seen.has(row.subject)) continue;
    seen.add(row.subject);
    const { body } = JSON.parse(row.json) as SignedRecord<string, BodyOf<'credential'>>;
    if (body.guardian === guardian) children.push(row.subject);
  }
  return children;
}

/** Names of identities from their latest profile record. */
export function nicknameOf(service: RecordService, identity: string): string | null {
  const row = service.db.get<{ json: string }>(
    `SELECT json FROM records WHERE type = :type AND author = :author
       AND status = 'active' AND json IS NOT NULL ORDER BY seq DESC LIMIT 1`,
    { type: RecordTypes.identity.type, author: identity },
  );
  if (!row) return null;
  return (JSON.parse(row.json) as SignedRecord<string, BodyOf<'identity'>>).body.nickname;
}

function friendTargets(service: RecordService, by: string): Set<string> {
  const rows = service.db.all<{ subject: string }>(
    `SELECT DISTINCT subject FROM records WHERE type = :type AND author = :by
       AND status = 'active' AND subject IS NOT NULL`,
    { type: RecordTypes.friendship.type, by },
  );
  return new Set(rows.map((row) => row.subject));
}

/** Friends of `identity`: both wrote a friendship record for each other. */
export function friendsOf(service: RecordService, identity: string): string[] {
  const mine = friendTargets(service, identity);
  const theirs = service.db.all<{ author: string }>(
    `SELECT DISTINCT author FROM records WHERE type = :type AND subject = :identity AND status = 'active'`,
    { type: RecordTypes.friendship.type, identity },
  );
  return theirs.map((row) => row.author).filter((author) => mine.has(author));
}

/** Latest guardian settings for a child, or null. */
export function guardianSettingsOf(
  service: RecordService,
  child: string,
): BodyOf<'guardianSettings'> | null {
  const row = service.db.get<{ json: string }>(
    `SELECT json FROM records WHERE type = :type AND subject = :child
       AND status = 'active' AND json IS NOT NULL ORDER BY seq DESC LIMIT 1`,
    { type: RecordTypes.guardianSettings.type, child },
  );
  return row
    ? (JSON.parse(row.json) as SignedRecord<string, BodyOf<'guardianSettings'>>).body
    : null;
}

/**
 * Friends that count: for a child with `approveFriends`, only those the parent
 * approved. Other packages should use this, not `friendsOf`.
 */
export function effectiveFriends(service: RecordService, identity: string): string[] {
  const friends = friendsOf(service, identity);
  const settings = guardianSettingsOf(service, identity);
  if (!settings?.approveFriends) return friends;
  const approved = new Set(settings.approvedFriends);
  return friends.filter((friend) => approved.has(friend));
}

export interface InstitutionView {
  id: string;
  hash: string;
  instance: string;
  body: BodyOf<'institution'>;
}

export function institutionsOf(service: RecordService, instance: string): InstitutionView[] {
  const rows = service.db.all<{ hash: string; json: string; instance: string }>(
    `SELECT hash, json, instance FROM records WHERE type = :type AND instance = :instance
       AND status = 'active' AND json IS NOT NULL ORDER BY seq`,
    { type: RecordTypes.institution.type, instance },
  );
  return rows.map((row) => ({
    id: institutionIdForHash(row.hash),
    hash: row.hash,
    instance: row.instance,
    body: (JSON.parse(row.json) as SignedRecord<string, BodyOf<'institution'>>).body,
  }));
}

export interface MemberView {
  identity: string;
  role: 'admin' | 'member' | 'readonly';
  title?: string;
}

/** Current members of an institution (latest membership per person, `removed` left out). */
export function membersOf(service: RecordService, institution: string): MemberView[] {
  const rows = service.db.all<{ json: string }>(
    `SELECT json FROM records WHERE type = :type AND status = 'active' AND json IS NOT NULL
       AND json LIKE :like ORDER BY seq DESC`,
    { type: RecordTypes.membership.type, like: `%${institution}%` },
  );
  const seen = new Set<string>();
  const members: MemberView[] = [];
  for (const row of rows) {
    const { body } = JSON.parse(row.json) as SignedRecord<string, BodyOf<'membership'>>;
    if (body.institution !== institution || seen.has(body.member)) continue;
    seen.add(body.member);
    if (body.role === 'removed') continue;
    members.push({
      identity: body.member,
      role: body.role,
      ...(body.title ? { title: body.title } : {}),
    });
  }
  return members.reverse();
}

/** Is the identity a member of an institution of the city (office or department) of this instance? */
export function isOfficial(service: RecordService, identity: string, instance: string): boolean {
  return service.memberships(identity).some((membership) => {
    if (membership.role !== 'admin' && membership.role !== 'member') return false;
    const found = institutionsOf(service, instance).find((i) => i.id === membership.institution);
    return !!found && (found.body.kind === 'office' || found.body.kind === 'department');
  });
}

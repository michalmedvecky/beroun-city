/**
 * How a record type is defined: body schema, who may write it, visibility,
 * expiry and limits. Every type in `types/` uses `defineRecordType`.
 */
import type { AgentRole, MemberRole, Tier } from './ids.js';
import type { Infer, ObjectDef, Schema, ValidationIssue } from './schema.js';

/** Visibility classes from docs/05-soukromi.md. */
export const VISIBILITIES = ['public', 'encrypted', 'private'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const VISIBILITY_LABELS: Record<Visibility, string> = {
  public: 'veřejné',
  encrypted: 'šifrované mezi zařízeními',
  private: 'neveřejné',
};

/**
 * Who may write a type. A record is allowed when at least one rule matches.
 * - `person`: a person signs with a device key of their identity and has at least `minTier`
 *   in the record's instance.
 * - `institution`: a person signs for an institution (`actingFor`) where they are a member
 *   with one of `roles` (default admin or member).
 * - `instance`: the instance itself signs with its root key.
 * - `agent`: an agent (moderator, connector, …) signs with its own key.
 * - `selfKey`: the author is the signing key itself (`author === deviceKey`), with no
 *   identity behind it. Used for anonymous ballots.
 */
export type WriterRule =
  | { kind: 'person'; minTier: Tier }
  | { kind: 'institution'; roles?: readonly MemberRole[] }
  | { kind: 'instance' }
  | { kind: 'agent'; role: AgentRole }
  | { kind: 'selfKey' };

export type AuthorKind = WriterRule['kind'];

export const SECOND = 1;
export const MINUTE = 60;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export interface ExpiryPolicy<B> {
  /**
   * Default expiry in seconds after creation, a function of the body, or null when
   * the type does not expire (identity and trust records).
   */
  default: number | null | ((body: B, createdAt: Date) => Date | null);
  /** Longest allowed lifetime in seconds. Null: no upper limit. */
  max: number | null;
  /**
   * City records are archived, not deleted (docs/03-zaznamy-a-jadro.md). When true
   * (the default), a public record written by the instance or for an institution
   * may have no expiry and is not bound by `max`. Set false for e.g. alerts.
   */
  cityArchive?: boolean;
}

export interface RecordTypeDefinition<B = unknown> {
  /** Type name in reverse domain form (NSID), e.g. `city.beroun.feed.post`. */
  type: string;
  /** Czech name for people, e.g. „příspěvek“. */
  title: string;
  /** One or two Czech sentences: what the record is for. */
  description: string;
  /** Work packages that mainly use it, e.g. ['05']. */
  usedBy: readonly string[];
  body: Schema<B, ObjectDef>;
  /** Allowed visibility classes; the first one is the default. */
  visibility: readonly [Visibility, ...Visibility[]];
  writers: readonly WriterRule[];
  expiry: ExpiryPolicy<B>;
  /** Body field indexed as `subject` (a record hash or an identity), for queries. */
  subjectField?: keyof B & string;
  /** Body field with a `point`, indexed for queries by area. */
  geoField?: keyof B & string;
  /** Per author and type. */
  rateLimit?: { count: number; perSeconds: number };
  /** False for types that only the server itself writes (checkpoint). */
  acceptFromClients?: boolean;
  /** Extra rules that need more than one field. Return Czech issues. */
  check?: (record: { body: B; visibility: Visibility }) => ValidationIssue[];
  /** A valid example body, used in docs and tests. */
  example: B;
}

export function defineRecordType<const T extends string, S extends Schema<unknown, ObjectDef>>(
  definition: Omit<RecordTypeDefinition<Infer<S>>, 'body' | 'type'> & { type: T; body: S },
): RecordTypeDefinition<Infer<S>> & { type: T } {
  return definition as unknown as RecordTypeDefinition<Infer<S>> & { type: T };
}

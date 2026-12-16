/**
 * The record service: ingest (příjem), reads, files, live changes, checkpoints
 * (seznam) and the sweeper (úklid). One instance per server, shared by all
 * instances of the platform (Beroun, Králův Dvůr).
 *
 * Feature packages use it through `ServerContext.records` (see ../features).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  RecordError,
  agentDid,
  agentRoleFromDid,
  authorKind,
  checkRecord,
  createRecord,
  getRecordType,
  identityIdForKey,
  instanceDid,
  isInstitutionId,
  recordHash,
  sha256Hex,
  tierAtLeast,
  tierRank,
  verifySignedCode,
  TIER_LABELS,
  RecordTypes,
  type AgentRole,
  type BodyOf,
  type CheckpointInfo,
  type FileInfo,
  type IdentityInfo,
  type InstanceInfo,
  type QueryResult,
  type RecordItem,
  type RecordTombstone,
  type RecordTypeDefinition,
  type RecordTypeKey,
  type SignedRecord,
  type Signer,
  type Tier,
  type Visibility,
  type WriterRule,
} from '@beroun/records';
import type { InstanceConfig, RecordsConfig } from '../config.js';
import type { BlobStore } from './blobs.js';
import { RecordDb, type Params, type RecordRow } from './db.js';
import type { ServiceKeys } from './keys.js';

const DAY_MS = 86_400_000;
/** Institutions that act for the city: they may take down, alert and label. */
const CITY_INSTITUTION_KINDS = ['office', 'department'];
const CITY_ONLY_TYPES = new Set<string>([
  RecordTypes.takedown.type,
  RecordTypes.alert.type,
  RecordTypes.label.type,
]);

/** Who reads: an identity proven by a signed session code, and its institutions. */
export interface Viewer {
  identity: string;
  institutions: string[];
}

export interface ParsedQuery {
  types?: string[];
  instances?: string[];
  author?: string;
  actingFor?: string;
  subject?: string;
  since?: number;
  until?: number;
  bbox?: [number, number, number, number];
  limit?: number;
  cursor?: number;
  order?: 'newest' | 'oldest';
  /** Only records with seq greater than this (live stream replay). */
  afterSeq?: number;
}

export interface IngestContext {
  record: SignedRecord;
  hash: string;
  definition: RecordTypeDefinition;
  service: RecordService;
  now: number;
  /** True for records written by server code and tools (seed, `signAs`), not by clients. */
  internal: boolean;
}

/**
 * Hides records of one type from reads (list, single record, live stream) while
 * a rule of a feature says they must not be public yet. Gets a batch, returns
 * the part that may be shown. Used by package 09: votes below the threshold.
 */
export type ReadFilter = (items: RecordItem[]) => RecordItem[];

/** Extra check of a feature package. Throw `RecordError` to refuse the record. */
export type IngestHook = (context: IngestContext) => void | Promise<void>;

export interface RecordAudience {
  visibility: Visibility;
  author: string;
  actingFor: string | null;
  members: string[];
}

/** `seq` is the server's order of acceptance, used as the SSE event id. */
export type RecordListener = (item: RecordItem, audience: RecordAudience, seq: number) => void;

export interface RecordServiceOptions {
  config: RecordsConfig;
  keys: ServiceKeys;
  blobs: BlobStore;
  db?: RecordDb;
  /** Clock in ms. Tests pass a fake one. */
  now?: () => number;
}

export const ALLOWED_MIME_TYPES: Record<string, 'image' | 'video'> = {
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/webp': 'image',
  'image/gif': 'image',
  'image/avif': 'image',
  'image/heic': 'image',
  'video/mp4': 'video',
  'video/webm': 'video',
  'video/quicktime': 'video',
};

function iso(ms: number | null): string | null {
  return ms === null ? null : new Date(ms).toISOString();
}

function forbidden(message: string): RecordError {
  return new RecordError('forbidden', message, [], 403);
}

export class RecordService {
  readonly db: RecordDb;
  readonly config: RecordsConfig;
  readonly keys: ServiceKeys;
  readonly blobs: BlobStore;
  readonly now: () => number;
  private readonly hooks = new Map<string, IngestHook[]>();
  private readonly readFilters = new Map<string, ReadFilter[]>();
  private readonly listeners = new Set<RecordListener>();
  private readonly instanceById: Map<string, InstanceConfig>;
  private readonly agentByKey = new Map<string, AgentRole>();

  constructor(options: RecordServiceOptions) {
    this.config = options.config;
    this.keys = options.keys;
    this.blobs = options.blobs;
    this.db = options.db ?? new RecordDb(options.config.databaseFile);
    this.now = options.now ?? Date.now;
    this.instanceById = new Map(options.config.instances.map((i) => [i.id, i]));
    for (const [role, signer] of options.keys.agents) this.agentByKey.set(signer.key, role);
  }

  // ------------------------------------------------------------------ instances

  instanceName(id: string): string {
    return this.instanceById.get(id)?.name ?? id;
  }

  instanceSigner(id: string): Signer {
    const signer = this.keys.instances.get(id);
    if (!signer) throw new RecordError('unknown_instance', `Neznámá instance: ${id}.`);
    return signer;
  }

  agentSigner(role: AgentRole): Signer {
    const signer = this.keys.agents.get(role);
    if (!signer) throw new Error(`Chybí klíč agenta ${role}.`);
    return signer;
  }

  instances(): InstanceInfo[] {
    return this.config.instances.map((instance) => ({
      id: instance.id,
      name: instance.name,
      did: instanceDid(instance.id),
      key: this.instanceSigner(instance.id).key,
      recognizes: this.recognitions(instance.id).map(({ instance: id, scopes }) => ({
        instance: id,
        scopes,
      })),
    }));
  }

  agents() {
    return [...this.keys.agents].map(([role, signer]) => ({
      role,
      did: agentDid(role),
      key: signer.key,
      types: Object.values(RecordTypes)
        .filter((d) =>
          (d.writers as readonly WriterRule[]).some((w) => w.kind === 'agent' && w.role === role),
        )
        .map((d) => d.type),
    }));
  }

  // ------------------------------------------------------------------ hooks and events

  /** Adds a check for one type, run after the built-in checks. For feature packages. */
  addIngestHook(type: string, hook: IngestHook): void {
    if (!getRecordType(type)) throw new Error(`Neznámý typ záznamu: ${type}`);
    const list = this.hooks.get(type) ?? [];
    list.push(hook);
    this.hooks.set(type, list);
  }

  /** Adds a rule that hides records of one type from every read until it lets them through. */
  addReadFilter(type: string, filter: ReadFilter): void {
    if (!getRecordType(type)) throw new Error(`Neznámý typ záznamu: ${type}`);
    const list = this.readFilters.get(type) ?? [];
    list.push(filter);
    this.readFilters.set(type, list);
  }

  /** Applies the read filters to a batch of items of any types. */
  filterReadable(items: RecordItem[]): RecordItem[] {
    if (this.readFilters.size === 0) return items;
    const byType = new Map<string, RecordItem[]>();
    for (const item of items) {
      const list = byType.get(item.record.$type) ?? [];
      list.push(item);
      byType.set(item.record.$type, list);
    }
    const allowed = new Set<string>();
    for (const [type, group] of byType) {
      let rest = group;
      for (const filter of this.readFilters.get(type) ?? []) rest = filter(rest);
      for (const item of rest) allowed.add(item.hash);
    }
    return items.filter((item) => allowed.has(item.hash));
  }

  /** Called for every accepted record. The listener decides who may see it. */
  onRecord(listener: RecordListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // ------------------------------------------------------------------ ingest

  /**
   * Accepts a signed record: checks the schema and signature, the instance, the
   * key, permissions by tier and role, limits and files, then stores it.
   * Throws `RecordError` with a Czech message. A record that is already stored
   * is returned again with `duplicate: true`.
   */
  async ingest(
    input: unknown,
    options: { internal?: boolean } = {},
  ): Promise<{ item: RecordItem; duplicate: boolean }> {
    const now = this.now();
    const { record, definition, media } = await checkRecord(input, { now });
    if (definition.acceptFromClients === false && !options.internal) {
      throw forbidden(`${definition.title}: tenhle záznam vydává jen server.`);
    }
    if (!this.instanceById.has(record.instance)) {
      throw new RecordError('unknown_instance', `Neznámá instance: ${record.instance}.`);
    }
    const hash = await recordHash(record);
    const existing = this.row(hash);
    if (existing) {
      if (existing.status !== 'active' || existing.json === null) {
        throw new RecordError('duplicate', 'Tenhle záznam už tu byl a byl smazán.', [], 409);
      }
      return { item: this.toItem(existing), duplicate: true };
    }

    const kind = authorKind(record);
    const genesis = await this.authorize(record, definition, kind);
    this.checkSemantics(record, definition, kind);
    if (!options.internal && (kind === 'person' || kind === 'institution' || kind === 'selfKey')) {
      this.checkLimits(record, definition, now);
    }
    const files = this.checkMedia(media);
    for (const hook of this.hooks.get(record.$type) ?? []) {
      await hook({ record, hash, definition, service: this, now, internal: !!options.internal });
    }

    const row = this.store(record, definition, hash, now, files, genesis);
    const item = this.toItem(row);
    if (
      record.$type === RecordTypes.takedown.type ||
      record.$type === RecordTypes.retraction.type
    ) {
      await this.cleanupFiles();
    }
    const members = record.audience ?? [];
    for (const listener of this.listeners) {
      try {
        listener(
          item,
          {
            visibility: record.visibility,
            author: record.author,
            actingFor: record.actingFor ?? null,
            members,
          },
          row.seq,
        );
      } catch (error) {
        console.error('Chyba v posluchači záznamů:', error);
      }
    }
    return { item, duplicate: false };
  }

  /** Signs a record with an instance or agent key and ingests it. For server code and tools. */
  async signAs<K extends RecordTypeKey>(
    signer: { instance: string } | { agent: AgentRole },
    typeKey: K,
    body: BodyOf<K>,
    options: {
      instance: string;
      expiresAt?: string | null;
      visibility?: Visibility;
      audience?: string[];
    },
  ): Promise<RecordItem> {
    const key =
      'agent' in signer ? this.agentSigner(signer.agent) : this.instanceSigner(signer.instance);
    const author = 'agent' in signer ? agentDid(signer.agent) : instanceDid(signer.instance);
    const record = await createRecord(typeKey, body, {
      ...options,
      author,
      signer: key,
      now: new Date(this.now()),
    });
    return (await this.ingest(record, { internal: true })).item;
  }

  /** Returns true when the record is a genesis identity record that binds its key. */
  private async authorize(
    record: SignedRecord,
    definition: RecordTypeDefinition,
    kind: WriterRule['kind'],
  ): Promise<boolean> {
    const rules = definition.writers.filter((rule) => rule.kind === kind);
    const who: Record<WriterRule['kind'], string> = {
      person: 'člověk sám za sebe',
      institution: 'člen za instituci',
      instance: 'instance',
      agent: 'tenhle agent',
      selfKey: 'jednorázový klíč',
    };
    if (!rules.length) {
      throw forbidden(`${definition.title}: tenhle záznam nemůže psát ${who[kind]}.`);
    }
    switch (kind) {
      case 'instance':
        if (record.deviceKey !== this.instanceSigner(record.instance).key) {
          throw new RecordError(
            'unknown_key',
            'Záznam za instanci musí podepsat klíč instance.',
            [],
            403,
          );
        }
        return false;
      case 'agent': {
        const role = agentRoleFromDid(record.author);
        if (!role || this.agentByKey.get(record.deviceKey) !== role) {
          throw new RecordError(
            'unknown_key',
            'Záznam za agenta musí podepsat klíč toho agenta.',
            [],
            403,
          );
        }
        if (!rules.some((rule) => rule.kind === 'agent' && rule.role === role)) {
          throw forbidden(`${definition.title}: agent ${role} tenhle typ psát nesmí.`);
        }
        return false;
      }
      case 'selfKey':
        return false;
      case 'person':
      case 'institution': {
        let genesis = false;
        const key = this.keyRow(record.deviceKey);
        if (!key) {
          const derived = await identityIdForKey(record.deviceKey);
          if (record.$type === RecordTypes.identity.type && record.author === derived) {
            genesis = true;
          } else {
            throw new RecordError(
              'unknown_key',
              'Tenhle klíč zařízení server nezná. Nejdřív založ identitu, nebo připoj klíč k té své.',
              [],
              403,
            );
          }
        } else {
          if (key.identity !== record.author) {
            throw new RecordError(
              'unknown_key',
              'Klíč zařízení nepatří k identitě autora.',
              [],
              403,
            );
          }
          if (key.revoked_at !== null) {
            throw new RecordError(
              'revoked_key',
              `Tenhle klíč byl zamčený ${new Date(key.revoked_at).toLocaleString('cs-CZ')}. Nové záznamy s ním nejdou.`,
              [],
              403,
            );
          }
        }
        if (kind === 'person') {
          const tier = this.effectiveTier(record.author, record.instance).tier;
          const allowed = rules.some(
            (rule) => rule.kind === 'person' && tierAtLeast(tier, rule.minTier),
          );
          if (!allowed) {
            const needed = rules
              .filter(
                (rule): rule is Extract<WriterRule, { kind: 'person' }> => rule.kind === 'person',
              )
              .map((rule) => rule.minTier)
              .sort((a, b) => tierRank(a) - tierRank(b))[0] as Tier;
            throw forbidden(
              `${definition.title}: potřebuješ stupeň „${TIER_LABELS[needed]}“, teď máš „${TIER_LABELS[tier]}“.`,
            );
          }
        } else {
          const institution = record.actingFor as string;
          if (!this.institution(institution)) {
            throw forbidden('Instituce, za kterou píšeš, neexistuje.');
          }
          const role = this.memberRole(institution, record.author);
          const allowed = rules.some(
            (rule) =>
              rule.kind === 'institution' &&
              role !== null &&
              (rule.roles ?? ['admin', 'member']).includes(role),
          );
          if (!allowed) {
            throw forbidden(
              role === null || role === 'removed'
                ? 'Za tuhle instituci psát nemůžeš, nejsi její člen.'
                : `${definition.title}: za instituci to smí jen ${rules.some((r) => r.kind === 'institution' && r.roles?.includes('admin')) ? 'správce' : 'člen'}.`,
            );
          }
        }
        return genesis;
      }
    }
  }

  /** Rules that depend on the content and on other records. */
  private checkSemantics(
    record: SignedRecord,
    definition: RecordTypeDefinition,
    kind: WriterRule['kind'],
  ): void {
    const body = record.body as Record<string, unknown>;
    switch (record.$type) {
      case RecordTypes.deviceKey.type: {
        if (kind === 'person' && body.identity !== record.author) {
          throw forbidden('Klíč můžeš připojit jen ke své identitě.');
        }
        if (this.keyRow(body.key as string)) {
          throw forbidden('Tenhle klíč už k nějaké identitě patří.');
        }
        if (!this.identityExists(body.identity as string)) {
          throw forbidden('Identita, ke které se klíč připojuje, neexistuje.');
        }
        break;
      }
      case RecordTypes.keyRevocation.type: {
        if (kind === 'person' && body.identity !== record.author) {
          throw forbidden('Zamknout můžeš jen klíč své identity.');
        }
        const key = this.keyRow(body.key as string);
        if (!key || key.identity !== body.identity)
          throw forbidden('Tenhle klíč k identitě nepatří.');
        if (key.revoked_at !== null) throw forbidden('Tenhle klíč už je zamčený.');
        break;
      }
      case RecordTypes.membership.type: {
        const institution = this.institution(body.institution as string);
        if (!institution) throw forbidden('Instituce neexistuje.');
        if (kind === 'instance' && institution.instance !== record.instance) {
          throw forbidden('Členy instituce jmenuje jen instance, která ji založila.');
        }
        if (kind === 'institution' && record.actingFor !== body.institution) {
          throw forbidden('Správce jmenuje členy jen své instituce.');
        }
        break;
      }
      case RecordTypes.retraction.type: {
        const subject = this.row(body.subject as string);
        if (!subject) throw forbidden('Záznam, který chceš smazat, tu není.');
        const own =
          subject.author === record.author ||
          (record.actingFor !== undefined && subject.acting_for === record.actingFor);
        if (!own) throw forbidden('Smazat můžeš jen vlastní záznam.');
        break;
      }
      case RecordTypes.takedown.type: {
        if (!this.row(body.subject as string)) throw forbidden('Stahovaný záznam tu není.');
        break;
      }
      case RecordTypes.recognition.type: {
        if (body.instance === record.instance)
          throw forbidden('Instance nemusí uznávat sama sebe.');
        break;
      }
    }
    if (kind === 'institution' && CITY_ONLY_TYPES.has(record.$type)) {
      const institution = this.institution(record.actingFor as string);
      const institutionKind = institution
        ? (JSON.parse(institution.json ?? '{}') as SignedRecord<string, { kind?: string }>).body
            ?.kind
        : undefined;
      if (
        !institution ||
        institution.instance !== record.instance ||
        !CITY_INSTITUTION_KINDS.includes(institutionKind ?? '')
      ) {
        throw forbidden(`${definition.title}: tohle smí jen úřad města této instance.`);
      }
    }
  }

  private checkLimits(record: SignedRecord, definition: RecordTypeDefinition, now: number): void {
    if (definition.rateLimit) {
      const { count } = this.db.get<{ count: number }>(
        'SELECT COUNT(*) AS count FROM records WHERE author = :author AND type = :type AND received_at > :since',
        {
          author: record.author,
          type: record.$type,
          since: now - definition.rateLimit.perSeconds * 1000,
        },
      ) ?? { count: 0 };
      if (count >= definition.rateLimit.count) {
        throw new RecordError(
          'rate_limited',
          `${definition.title}: na dnešek toho bylo dost. Zkus to později.`,
          [],
          429,
        );
      }
    }
    const { count } = this.db.get<{ count: number }>(
      'SELECT COUNT(*) AS count FROM records WHERE author = :author AND received_at > :since',
      { author: record.author, since: now - 3_600_000 },
    ) ?? { count: 0 };
    if (count >= this.config.maxRecordsPerHour) {
      throw new RecordError('rate_limited', 'Moc záznamů za hodinu. Zpomal.', [], 429);
    }
  }

  private checkMedia(media: unknown[]): string[] {
    const hashes: string[] = [];
    for (const item of media as { hash: string; mimeType: string; size: number }[]) {
      const file = this.fileInfo(item.hash);
      if (!file) {
        throw new RecordError('missing_file', 'Záznam odkazuje na soubor, který nebyl nahrán.', [
          { path: 'body', message: `soubor ${item.hash.slice(0, 12)}… chybí` },
        ]);
      }
      if (file.mimeType !== item.mimeType || file.size !== item.size) {
        throw new RecordError(
          'invalid_schema',
          'Typ nebo velikost souboru v záznamu nesedí s nahraným souborem.',
        );
      }
      hashes.push(item.hash);
    }
    return hashes;
  }

  private store(
    record: SignedRecord,
    definition: RecordTypeDefinition,
    hash: string,
    now: number,
    files: string[],
    genesis: boolean,
  ): RecordRow {
    const body = record.body as Record<string, unknown>;
    const subjectValue = definition.subjectField ? body[definition.subjectField] : undefined;
    const geo = definition.geoField
      ? (body[definition.geoField] as { lat: number; lon: number } | undefined)
      : undefined;
    return this.db.transaction(() => {
      this.db.run(
        `INSERT INTO records (hash, type, instance, author, acting_for, device_key, subject, visibility,
           created_at, expires_at, received_at, lat, lon, status, json)
         VALUES (:hash, :type, :instance, :author, :acting_for, :device_key, :subject, :visibility,
           :created_at, :expires_at, :received_at, :lat, :lon, 'active', :json)`,
        {
          hash,
          type: record.$type,
          instance: record.instance,
          author: record.author,
          acting_for: record.actingFor ?? null,
          device_key: record.deviceKey,
          subject: typeof subjectValue === 'string' ? subjectValue : null,
          visibility: record.visibility,
          created_at: Date.parse(record.createdAt),
          expires_at: record.expiresAt === null ? null : Date.parse(record.expiresAt),
          received_at: now,
          lat: geo ? geo.lat / 1e6 : null,
          lon: geo ? geo.lon / 1e6 : null,
          json: JSON.stringify(record),
        },
      );
      for (const member of new Set(record.audience ?? [])) {
        this.db.run('INSERT INTO record_audience (hash, member) VALUES (:hash, :member)', {
          hash,
          member,
        });
      }
      for (const file of new Set(files)) {
        this.db.run('INSERT INTO record_media (hash, file) VALUES (:hash, :file)', { hash, file });
        this.db.run('UPDATE files SET used = 1 WHERE hash = :file', { file });
      }
      if (genesis) {
        this.db.run(
          'INSERT INTO keys (key, identity, added_at, record) VALUES (:key, :identity, :now, :hash)',
          {
            key: record.deviceKey,
            identity: record.author,
            now,
            hash,
          },
        );
      }
      switch (record.$type) {
        case RecordTypes.deviceKey.type:
          this.db.run(
            'INSERT INTO keys (key, identity, added_at, record) VALUES (:key, :identity, :now, :hash)',
            {
              key: body.key as string,
              identity: body.identity as string,
              now,
              hash,
            },
          );
          break;
        case RecordTypes.keyRevocation.type:
          this.db.run('UPDATE keys SET revoked_at = :now WHERE key = :key', {
            key: body.key as string,
            now,
          });
          break;
        case RecordTypes.retraction.type:
          this.db.run(
            "UPDATE records SET status = 'retracted', hidden_at = :now, hidden_by = :hash WHERE hash = :subject AND status = 'active'",
            { now, hash, subject: body.subject as string },
          );
          break;
        case RecordTypes.takedown.type:
          this.db.run(
            "UPDATE records SET status = 'takenDown', hidden_at = :now, hidden_by = :hash, reason = :reason, json = NULL WHERE hash = :subject",
            { now, hash, subject: body.subject as string, reason: body.reason as string },
          );
          this.db.run('DELETE FROM record_media WHERE hash = :subject', {
            subject: body.subject as string,
          });
          break;
      }
      return this.row(hash) as RecordRow;
    });
  }

  // ------------------------------------------------------------------ state

  row(hash: string): RecordRow | undefined {
    return this.db.get<RecordRow>('SELECT * FROM records WHERE hash = :hash', { hash });
  }

  keyRow(key: string) {
    return this.db.get<{
      key: string;
      identity: string;
      added_at: number;
      revoked_at: number | null;
    }>('SELECT * FROM keys WHERE key = :key', { key });
  }

  identityExists(identity: string): boolean {
    return !!this.db.get('SELECT 1 AS one FROM keys WHERE identity = :identity LIMIT 1', {
      identity,
    });
  }

  /** The founding record of an institution, by institution id. */
  institution(id: string): RecordRow | undefined {
    if (!isInstitutionId(id)) return undefined;
    const prefix = id.slice('did:demo:org:'.length);
    if (!/^[0-9a-f]{32}$/.test(prefix)) return undefined;
    return this.db.get<RecordRow>(
      "SELECT * FROM records WHERE type = :type AND hash >= :low AND hash < :high AND status = 'active' LIMIT 1",
      { type: RecordTypes.institution.type, low: prefix, high: `${prefix}g` },
    );
  }

  /** Current role of a member in an institution, from the latest membership record. */
  memberRole(
    institution: string,
    member: string,
  ): 'admin' | 'member' | 'readonly' | 'removed' | null {
    const rows = this.db.all<{ json: string }>(
      "SELECT json FROM records WHERE type = :type AND subject = :member AND status = 'active' AND json IS NOT NULL ORDER BY seq DESC",
      { type: RecordTypes.membership.type, member },
    );
    for (const row of rows) {
      const record = JSON.parse(row.json) as SignedRecord<string, BodyOf<'membership'>>;
      if (record.body.institution === institution) return record.body.role;
    }
    return null;
  }

  /** Institutions where the identity is an active member (any role but removed). */
  memberships(identity: string): IdentityInfo['memberships'] {
    const rows = this.db.all<{ json: string }>(
      "SELECT json FROM records WHERE type = :type AND subject = :member AND status = 'active' AND json IS NOT NULL ORDER BY seq DESC",
      { type: RecordTypes.membership.type, member: identity },
    );
    const seen = new Map<string, IdentityInfo['memberships'][number] | null>();
    for (const row of rows) {
      const { body } = JSON.parse(row.json) as SignedRecord<string, BodyOf<'membership'>>;
      if (seen.has(body.institution)) continue;
      seen.set(
        body.institution,
        body.role === 'removed'
          ? null
          : {
              institution: body.institution,
              role: body.role,
              ...(body.title ? { title: body.title } : {}),
            },
      );
    }
    return [...seen.values()].filter((m): m is NonNullable<typeof m> => m !== null);
  }

  private latestCredential(
    identity: string,
    issuerInstance: string,
  ): { tier: Tier; hash: string } | null {
    const now = this.now();
    const row = this.db.get<{ json: string; hash: string }>(
      `SELECT json, hash FROM records WHERE type = :type AND subject = :subject AND author = :author
         AND status = 'active' AND json IS NOT NULL AND (expires_at IS NULL OR expires_at > :now)
       ORDER BY seq DESC LIMIT 1`,
      {
        type: RecordTypes.credential.type,
        subject: identity,
        author: instanceDid(issuerInstance),
        now,
      },
    );
    if (!row) return null;
    const { body } = JSON.parse(row.json) as SignedRecord<string, BodyOf<'credential'>>;
    if (body.validUntil && Date.parse(body.validUntil) <= now) return null;
    return { tier: body.tier, hash: row.hash };
  }

  /** Instances recognised by `instance`, latest record per recognised instance. */
  recognitions(instance: string): { instance: string; scopes: string[] }[] {
    const now = this.now();
    const rows = this.db.all<{ json: string }>(
      "SELECT json FROM records WHERE type = :type AND author = :author AND status = 'active' AND json IS NOT NULL ORDER BY seq DESC",
      { type: RecordTypes.recognition.type, author: instanceDid(instance) },
    );
    const seen = new Set<string>();
    const out: { instance: string; scopes: string[] }[] = [];
    for (const row of rows) {
      const { body } = JSON.parse(row.json) as SignedRecord<string, BodyOf<'recognition'>>;
      if (seen.has(body.instance)) continue;
      seen.add(body.instance);
      if (body.validUntil && Date.parse(body.validUntil) <= now) continue;
      out.push({ instance: body.instance, scopes: body.scopes });
    }
    return out;
  }

  /**
   * Tier of an identity in an instance: the latest credential of that instance,
   * or visitor when a recognised instance verified it (a foreign citizen is
   * never more than a visitor, docs/11-federace.md).
   */
  effectiveTier(
    identity: string,
    instance: string,
  ): IdentityInfo['tiers'][string] & { tier: Tier } {
    const local = this.latestCredential(identity, instance);
    let best: IdentityInfo['tiers'][string] & { tier: Tier } = local
      ? { tier: local.tier, via: 'credential', credential: local.hash }
      : { tier: 'anonymous', via: 'none' };
    if (tierRank(best.tier) < tierRank('visitor')) {
      for (const recognized of this.recognitions(instance)) {
        if (!recognized.scopes.includes('identity')) continue;
        const foreign = this.latestCredential(identity, recognized.instance);
        if (foreign && tierAtLeast(foreign.tier, 'visitor')) {
          best = { tier: 'visitor', via: 'recognition', credential: foreign.hash };
          break;
        }
      }
    }
    return best;
  }

  identityInfo(identity: string): IdentityInfo | null {
    const keys = this.db.all<{ key: string; added_at: number; revoked_at: number | null }>(
      'SELECT key, added_at, revoked_at FROM keys WHERE identity = :identity ORDER BY added_at',
      { identity },
    );
    if (!keys.length) return null;
    const tiers: IdentityInfo['tiers'] = {};
    for (const instance of this.config.instances)
      tiers[instance.id] = this.effectiveTier(identity, instance.id);
    return {
      identity,
      keys: keys.map((k) => ({
        key: k.key,
        addedAt: iso(k.added_at) as string,
        revokedAt: iso(k.revoked_at),
      })),
      tiers,
      memberships: this.memberships(identity),
    };
  }

  /** Verifies `Authorization: Signed <code>`: a fresh session code signed by a valid key of the identity. */
  async viewerFromCode(code: string): Promise<Viewer> {
    let verified;
    try {
      verified = await verifySignedCode<{ identity?: unknown }>(code, {
        kind: 'session',
        now: this.now(),
      });
    } catch (error) {
      throw new RecordError(
        'forbidden',
        error instanceof Error ? error.message : 'Neplatné přihlášení.',
        [],
        401,
      );
    }
    const identity = verified.data?.identity;
    const key = this.keyRow(verified.key);
    if (
      typeof identity !== 'string' ||
      !key ||
      key.identity !== identity ||
      key.revoked_at !== null
    ) {
      throw new RecordError(
        'unknown_key',
        'Klíč v přihlášení nepatří k identitě, nebo je zamčený.',
        [],
        401,
      );
    }
    if (Date.parse(verified.expiresAt) - Date.parse(verified.issuedAt) > DAY_MS) {
      throw new RecordError('forbidden', 'Přihlášení smí platit nejvýš den.', [], 401);
    }
    return { identity, institutions: this.memberships(identity).map((m) => m.institution) };
  }

  /** May this viewer read a record with this visibility? */
  canSee(
    audience: Omit<RecordAudience, 'visibility'> & { visibility: string },
    viewer: Viewer | null,
  ): boolean {
    if (audience.visibility === 'public') return true;
    if (!viewer) return false;
    const mine = new Set([viewer.identity, ...viewer.institutions]);
    return (
      audience.author === viewer.identity ||
      (audience.actingFor !== null && mine.has(audience.actingFor)) ||
      audience.members.some((member) => mine.has(member))
    );
  }

  // ------------------------------------------------------------------ reads

  toItem(row: RecordRow): RecordItem {
    return {
      hash: row.hash,
      record: JSON.parse(row.json as string) as SignedRecord,
      instance: row.instance,
      instanceName: this.instanceName(row.instance),
      receivedAt: iso(row.received_at) as string,
      validFrom: iso(row.checkpointed_at),
      checkpoint: row.checkpoint_seq,
      status: 'active',
    };
  }

  private visibilitySql(viewer: Viewer | null, params: Params): string {
    if (!viewer) return "visibility = 'public'";
    const mine = [viewer.identity, ...viewer.institutions];
    const names = mine.map((value, index) => {
      params[`v${index}`] = value;
      return `:v${index}`;
    });
    return `(visibility = 'public' OR author = :v0 OR acting_for IN (${names.join(',')})
      OR EXISTS (SELECT 1 FROM record_audience a WHERE a.hash = records.hash AND a.member IN (${names.join(',')})))`;
  }

  query(query: ParsedQuery, viewer: Viewer | null): QueryResult {
    const params: Params = { now: this.now() };
    const where = [
      "status = 'active'",
      'json IS NOT NULL',
      '(expires_at IS NULL OR expires_at > :now)',
    ];
    const inList = (column: string, values: string[], prefix: string) => {
      const names = values.map((value, index) => {
        params[`${prefix}${index}`] = value;
        return `:${prefix}${index}`;
      });
      where.push(`${column} IN (${names.join(',')})`);
    };
    if (query.types?.length) inList('type', query.types, 't');
    if (query.instances?.length) inList('instance', query.instances, 'i');
    if (query.author) {
      where.push('author = :author');
      params.author = query.author;
    }
    if (query.actingFor) {
      where.push('acting_for = :actingFor');
      params.actingFor = query.actingFor;
    }
    if (query.subject) {
      where.push('subject = :subject');
      params.subject = query.subject;
    }
    if (query.since !== undefined) {
      where.push('received_at >= :since');
      params.since = query.since;
    }
    if (query.until !== undefined) {
      where.push('received_at < :until');
      params.until = query.until;
    }
    if (query.bbox) {
      const [minLon, minLat, maxLon, maxLat] = query.bbox;
      where.push('lat BETWEEN :minLat AND :maxLat AND lon BETWEEN :minLon AND :maxLon');
      Object.assign(params, { minLon, minLat, maxLon, maxLat });
    }
    if (query.afterSeq !== undefined) {
      where.push('seq > :afterSeq');
      params.afterSeq = query.afterSeq;
    }
    const oldest = query.order === 'oldest';
    if (query.cursor !== undefined) {
      where.push(oldest ? 'seq > :cursor' : 'seq < :cursor');
      params.cursor = query.cursor;
    }
    where.push(this.visibilitySql(viewer, params));
    const limit = Math.min(Math.max(query.limit ?? 50, 1), 200);
    params.limit = limit + 1;
    const rows = this.db.all<RecordRow>(
      `SELECT * FROM records WHERE ${where.join(' AND ')} ORDER BY seq ${oldest ? 'ASC' : 'DESC'} LIMIT :limit`,
      params,
    );
    const page = rows.slice(0, limit);
    return {
      items: this.filterReadable(page.map((row) => this.toItem(row))),
      cursor: rows.length > limit ? String(page.at(-1)?.seq) : null,
    };
  }

  /** One record by hash: the item, a tombstone, or null when missing or not visible to the viewer. */
  get(hash: string, viewer: Viewer | null): RecordItem | RecordTombstone | null {
    const row = this.row(hash);
    if (!row) return null;
    const members = this.db
      .all<{ member: string }>('SELECT member FROM record_audience WHERE hash = :hash', { hash })
      .map((r) => r.member);
    if (
      !this.canSee(
        { visibility: row.visibility, author: row.author, actingFor: row.acting_for, members },
        viewer,
      )
    ) {
      return null;
    }
    const now = this.now();
    const tombstone = (status: RecordTombstone['status']): RecordTombstone => ({
      hash,
      status,
      instance: row.instance,
      receivedAt: iso(row.received_at) as string,
      validFrom: iso(row.checkpointed_at),
      checkpoint: row.checkpoint_seq,
      ...(row.reason ? { reason: row.reason } : {}),
      ...(row.hidden_by ? { by: row.hidden_by } : {}),
    });
    if (row.status !== 'active') return tombstone(row.status);
    if (row.json === null) return tombstone('purged');
    if (row.expires_at !== null && row.expires_at <= now) return tombstone('expired');
    const item = this.toItem(row);
    return this.filterReadable([item]).length ? item : null;
  }

  /** Records accepted after `afterSeq`, oldest first, for resuming a live stream. */
  replayAfter(
    afterSeq: number,
    filter: { types?: string[]; instances?: string[] },
    viewer: Viewer | null,
    limit = 500,
  ) {
    const result = this.query(
      {
        types: filter.types,
        instances: filter.instances,
        afterSeq,
        order: 'oldest',
        limit: Math.min(limit, 200),
      },
      viewer,
    );
    return result.items.map((item) => ({ item, seq: (this.row(item.hash) as RecordRow).seq }));
  }

  /** Audience of a stored record, for live stream replay. */
  audienceOf(row: RecordRow): RecordAudience {
    const members = this.db
      .all<{ member: string }>('SELECT member FROM record_audience WHERE hash = :hash', {
        hash: row.hash,
      })
      .map((r) => r.member);
    return {
      visibility: row.visibility as Visibility,
      author: row.author,
      actingFor: row.acting_for,
      members,
    };
  }

  // ------------------------------------------------------------------ files

  fileInfo(hash: string): FileInfo | null {
    const row = this.db.get<{ hash: string; mime: string; size: number }>(
      'SELECT * FROM files WHERE hash = :hash',
      { hash },
    );
    return row ? { hash: row.hash, mimeType: row.mime, size: row.size } : null;
  }

  /** Stores an uploaded photo or video under its hash. */
  async putFile(bytes: Uint8Array, mimeType: string, uploader: string | null): Promise<FileInfo> {
    const kind = ALLOWED_MIME_TYPES[mimeType];
    if (!kind) {
      throw new RecordError(
        'invalid_schema',
        'Tenhle typ souboru neberu. Pošli fotku (JPEG, PNG, WebP, HEIC) nebo video (MP4, WebM, MOV).',
        [],
        415,
      );
    }
    const limit = kind === 'image' ? this.config.maxImageBytes : this.config.maxVideoBytes;
    if (bytes.length > limit) {
      throw new RecordError(
        'too_large',
        `Soubor je moc velký (nejvýš ${Math.round(limit / 1024 / 1024)} MB).`,
        [],
        413,
      );
    }
    if (bytes.length === 0) throw new RecordError('malformed', 'Soubor je prázdný.');
    const hash = await sha256Hex(bytes);
    const existing = this.fileInfo(hash);
    if (existing) return existing;
    await this.blobs.put(hash, bytes, mimeType);
    this.db.run(
      'INSERT OR IGNORE INTO files (hash, mime, size, uploaded_at, uploader) VALUES (:hash, :mime, :size, :now, :uploader)',
      { hash, mime: mimeType, size: bytes.length, now: this.now(), uploader },
    );
    return { hash, mimeType, size: bytes.length };
  }

  uploadsSince(uploader: string, since: number): number {
    return (
      this.db.get<{ count: number }>(
        'SELECT COUNT(*) AS count FROM files WHERE uploader = :uploader AND uploaded_at > :since',
        {
          uploader,
          since,
        },
      )?.count ?? 0
    );
  }

  // ------------------------------------------------------------------ checkpoint

  /**
   * Issues a signed checkpoint per instance with the hashes of records accepted
   * since the last one. Instances without new records are skipped. Records are
   * valid from the checkpoint time. Writes the checkpoint as a file when there
   * is a data directory.
   */
  async createCheckpoints(): Promise<CheckpointInfo[]> {
    const issued: CheckpointInfo[] = [];
    for (const instance of this.config.instances) {
      const pending = this.db.all<{ hash: string }>(
        'SELECT hash FROM records WHERE instance = :instance AND checkpoint_seq IS NULL AND type != :type ORDER BY seq',
        { instance: instance.id, type: RecordTypes.checkpoint.type },
      );
      if (!pending.length) continue;
      const last = this.db.get<{ seq: number; hash: string }>(
        'SELECT seq, hash FROM checkpoints WHERE instance = :instance ORDER BY seq DESC LIMIT 1',
        { instance: instance.id },
      );
      const seq = (last?.seq ?? 0) + 1;
      const hashes = pending.map((p) => p.hash);
      const item = await this.signAs(
        { instance: instance.id },
        'checkpoint',
        { seq, hashes, ...(last ? { previous: last.hash } : {}) },
        { instance: instance.id, expiresAt: null },
      );
      const issuedAt = Date.parse(item.receivedAt);
      this.db.transaction(() => {
        const update = this.db.db.prepare(
          'UPDATE records SET checkpoint_seq = :seq, checkpointed_at = :at WHERE hash = :hash',
        );
        for (const hash of [...hashes, item.hash]) update.run({ seq, at: issuedAt, hash });
        this.db.run(
          'INSERT INTO checkpoints (instance, seq, hash, issued_at, count) VALUES (:instance, :seq, :hash, :at, :count)',
          { instance: instance.id, seq, hash: item.hash, at: issuedAt, count: hashes.length },
        );
      });
      if (this.config.dataDir) {
        const dir = join(this.config.dataDir, 'checkpoints', instance.id);
        await mkdir(dir, { recursive: true });
        const content = `${JSON.stringify({ hash: item.hash, record: item.record }, null, 2)}\n`;
        await writeFile(join(dir, `${String(seq).padStart(8, '0')}.json`), content);
        await writeFile(join(dir, 'latest.json'), content);
      }
      issued.push(this.checkpointInfo(instance.id, seq, item.hash, issuedAt, hashes.length));
    }
    return issued;
  }

  private checkpointInfo(
    instance: string,
    seq: number,
    hash: string,
    issuedAt: number,
    count: number,
  ): CheckpointInfo {
    return {
      instance,
      seq,
      hash,
      issuedAt: iso(issuedAt) as string,
      count,
      url: `/api/checkpoints/${instance}/${seq}`,
    };
  }

  checkpoints(instance: string, limit = 20): CheckpointInfo[] {
    return this.db
      .all<{ seq: number; hash: string; issued_at: number; count: number }>(
        'SELECT * FROM checkpoints WHERE instance = :instance ORDER BY seq DESC LIMIT :limit',
        { instance, limit },
      )
      .map((row) => this.checkpointInfo(instance, row.seq, row.hash, row.issued_at, row.count));
  }

  checkpoint(instance: string, seq: number): RecordItem | null {
    const row = this.db.get<{ hash: string }>(
      'SELECT hash FROM checkpoints WHERE instance = :instance AND seq = :seq',
      {
        instance,
        seq,
      },
    );
    if (!row) return null;
    const record = this.row(row.hash);
    return record ? this.toItem(record) : null;
  }

  // ------------------------------------------------------------------ sweeper

  /**
   * The sweeper: after expiry plus the grace period (default a month), deletes
   * the body and files of a record and keeps only its hash, which stays in the
   * checkpoint. Also deletes uploaded files that no record uses.
   */
  async sweep(): Promise<{ purged: number; filesDeleted: number }> {
    const cutoff = this.now() - this.config.purgeAfterSeconds * 1000;
    const purged = this.db.transaction(() => {
      const rows = this.db.all<{ hash: string }>(
        `SELECT hash FROM records WHERE json IS NOT NULL AND status IN ('active', 'retracted')
           AND (CASE WHEN hidden_at IS NOT NULL AND (expires_at IS NULL OR hidden_at < expires_at)
                     THEN hidden_at ELSE expires_at END) < :cutoff`,
        { cutoff },
      );
      for (const { hash } of rows) {
        this.db.run("UPDATE records SET json = NULL, status = 'purged' WHERE hash = :hash", {
          hash,
        });
        this.db.run('DELETE FROM record_media WHERE hash = :hash', { hash });
        this.db.run('DELETE FROM record_audience WHERE hash = :hash', { hash });
      }
      return rows.length;
    });
    const filesDeleted = await this.cleanupFiles();
    return { purged, filesDeleted };
  }

  /** Deletes files that no stored record uses: right away when they were used, after a day when never used. */
  private async cleanupFiles(): Promise<number> {
    const orphanCutoff = this.now() - this.config.orphanFileSeconds * 1000;
    const rows = this.db.all<{ hash: string }>(
      `SELECT f.hash FROM files f WHERE NOT EXISTS (SELECT 1 FROM record_media m WHERE m.file = f.hash)
         AND (f.uploaded_at < :cutoff OR f.used = 1)`,
      { cutoff: orphanCutoff },
    );
    for (const { hash } of rows) {
      await this.blobs.delete(hash);
      this.db.run('DELETE FROM files WHERE hash = :hash', { hash });
    }
    return rows.length;
  }

  /** Issues 90-day delegations for agent keys that do not have a valid one yet. */
  async ensureDelegations(): Promise<number> {
    let issued = 0;
    const now = this.now();
    for (const instance of this.config.instances) {
      for (const [role, signer] of this.keys.agents) {
        const rows = this.db.all<{ json: string }>(
          "SELECT json FROM records WHERE type = :type AND author = :author AND subject = :agent AND status = 'active' AND json IS NOT NULL",
          {
            type: RecordTypes.delegation.type,
            author: instanceDid(instance.id),
            agent: agentDid(role),
          },
        );
        const valid = rows.some((row) => {
          const { body } = JSON.parse(row.json) as SignedRecord<string, BodyOf<'delegation'>>;
          return body.key === signer.key && Date.parse(body.validUntil) > now + 7 * DAY_MS;
        });
        if (valid) continue;
        await this.signAs(
          { instance: instance.id },
          'delegation',
          {
            agent: agentDid(role),
            role,
            key: signer.key,
            validUntil: new Date(now + 90 * DAY_MS).toISOString(),
          },
          { instance: instance.id, expiresAt: null },
        );
        issued++;
      }
    }
    return issued;
  }

  /** Deletes all records, files and checkpoints. For reset (package 04) and tests. */
  async clearAll(): Promise<void> {
    const files = this.db.all<{ hash: string }>('SELECT hash FROM files');
    for (const { hash } of files) await this.blobs.delete(hash);
    this.db.clear();
  }

  close(): void {
    this.listeners.clear();
    this.db.close();
  }
}

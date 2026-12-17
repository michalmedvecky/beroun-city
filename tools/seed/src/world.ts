/**
 * The toolbox the seed builds on: people with deterministic keys, institutions,
 * and a single place where records are signed and accepted by the server.
 */
import {
  agentDid,
  createRecord,
  identityIdForKey,
  instanceDid,
  institutionIdForHash,
  signerFromSeed,
  type AgentRole,
  type BodyOf,
  type Media,
  type RecordTypeKey,
  type Signer,
  type Visibility,
} from '@beroun/records';
import type { RecordService } from '@beroun/server/tooling';
import { IMAGE_SPECS, renderImage } from './images.js';
import type { SeedPhoto } from './photos.js';
import { INSTITUTIONS, type InstitutionSpec } from './institutions.js';
import { buildPeople, personSeed, type InstanceId, type PersonSpec } from './people.js';
import { createRng, type Rng } from './rng.js';

/** What the seed needs from the record service (the real `RecordService` fits). */
export type WorldService = Pick<
  RecordService,
  'now' | 'ingest' | 'instanceSigner' | 'agentSigner' | 'putFile' | 'config' | 'createCheckpoints'
>;

export interface Actor {
  spec: PersonSpec;
  id: string;
  signer: Signer;
}

export interface Org {
  spec: InstitutionSpec;
  id: string;
  /** Hash of the founding record. */
  hash: string;
}

export interface PutOptions {
  /** Creation time, ms. Must not be later than the reset moment. */
  at: number;
  instance?: InstanceId;
  /** Slug of the institution the person writes for. */
  forOrg?: string;
  visibility?: Visibility;
  /** Identity ids or institution ids who may read a private record. */
  audience?: string[];
  /** Absolute expiry in ms; null for none (only where the type allows). Default: the type's. */
  expiresAt?: number | null;
}

/** Institutions are founded at a fixed date, so their ids stay the same after every reset. */
export const FOUNDED_AT = Date.parse('2026-01-01T00:00:00.000Z');

export class World {
  readonly t0: number;
  readonly rng: Rng;
  readonly actors = new Map<string, Actor>();
  readonly orgs = new Map<string, Org>();
  readonly counts = new Map<string, number>();
  readonly images: Media[] = [];
  /** Hashes by a name the seed gave them, so that later steps can refer to records. */
  readonly refs = new Map<string, string>();

  constructor(
    readonly service: WorldService,
    now: number,
  ) {
    this.t0 = now;
    this.rng = createRng(20_261_216);
  }

  // ------------------------------------------------------------ lookups

  actor(slug: string): Actor {
    const actor = this.actors.get(slug);
    if (!actor) throw new Error(`Smyšlený obyvatel ${slug} neexistuje.`);
    return actor;
  }

  org(slug: string): Org {
    const org = this.orgs.get(slug);
    if (!org) throw new Error(`Instituce ${slug} neexistuje.`);
    return org;
  }

  peopleIn(instance: InstanceId): Actor[] {
    return [...this.actors.values()].filter((a) => a.spec.instance === instance);
  }

  /** People who may write posts, offers and so on (visitor and above). */
  writers(instance: InstanceId): Actor[] {
    return this.peopleIn(instance).filter(
      (a) => a.spec.tier !== 'anonymous' && a.spec.ageGroup !== 'under13',
    );
  }

  /** Slugs of people matching a condition, in a stable order. */
  find(instance: InstanceId, test: (spec: PersonSpec) => boolean): Actor[] {
    return this.peopleIn(instance).filter((a) => test(a.spec));
  }

  /** Members (any role) of an institution. */
  members(orgSlug: string): Actor[] {
    return [...this.actors.values()].filter((a) =>
      a.spec.memberships.some((m) => m.institution === orgSlug),
    );
  }

  // ------------------------------------------------------------ time

  /** Milliseconds before the reset moment. */
  ago(ms: number): number {
    return this.t0 - ms;
  }

  /** A random moment between `minMs` and `maxMs` before the reset. */
  agoBetween(minMs: number, maxMs: number): number {
    return this.t0 - Math.round(minMs + this.rng.next() * (maxMs - minMs));
  }

  // ------------------------------------------------------------ counting

  private count(key: string): void {
    this.counts.set(key, (this.counts.get(key) ?? 0) + 1);
  }

  // ------------------------------------------------------------ signing

  private async accept<K extends RecordTypeKey>(
    typeKey: K,
    body: BodyOf<K>,
    who: { author: string; signer: Signer; instance: string; actingFor?: string },
    options: Omit<PutOptions, 'instance' | 'forOrg'>,
  ): Promise<string> {
    if (options.at > this.t0) throw new Error(`Záznam ${typeKey} z budoucnosti.`);
    const record = await createRecord(typeKey, body, {
      instance: who.instance,
      author: who.author,
      signer: who.signer,
      actingFor: who.actingFor,
      visibility: options.visibility,
      audience: options.audience,
      expiresAt:
        options.expiresAt === undefined
          ? undefined
          : options.expiresAt === null
            ? null
            : new Date(options.expiresAt).toISOString(),
      now: new Date(options.at),
    });
    const { item } = await this.service.ingest(record, { internal: true });
    this.count(typeKey);
    return item.hash;
  }

  /** A person signs, the server accepts. Returns the hash of the record. */
  async person<K extends RecordTypeKey>(
    slug: string,
    typeKey: K,
    body: BodyOf<K>,
    options: PutOptions,
  ): Promise<string> {
    const actor = this.actor(slug);
    const { instance, forOrg, ...rest } = options;
    return this.accept(
      typeKey,
      body,
      {
        author: actor.id,
        signer: actor.signer,
        instance: instance ?? actor.spec.instance,
        actingFor: forOrg ? this.org(forOrg).id : undefined,
      },
      rest,
    );
  }

  async instance<K extends RecordTypeKey>(
    instance: InstanceId,
    typeKey: K,
    body: BodyOf<K>,
    options: Omit<PutOptions, 'instance' | 'forOrg'>,
  ): Promise<string> {
    return this.accept(
      typeKey,
      body,
      { author: instanceDid(instance), signer: this.service.instanceSigner(instance), instance },
      options,
    );
  }

  async agent<K extends RecordTypeKey>(
    role: AgentRole,
    typeKey: K,
    body: BodyOf<K>,
    options: Omit<PutOptions, 'forOrg'> & { instance: InstanceId },
  ): Promise<string> {
    const { instance, ...rest } = options;
    return this.accept(
      typeKey,
      body,
      { author: agentDid(role), signer: this.service.agentSigner(role), instance },
      rest,
    );
  }

  // ------------------------------------------------------------ setup

  /** Founds institutions and creates the people with their keys. Records come later. */
  async prepare(): Promise<void> {
    for (const spec of buildPeople()) {
      const signer = await signerFromSeed(personSeed(spec.slug));
      this.actors.set(spec.slug, { spec, signer, id: await identityIdForKey(signer.key) });
    }
    for (const spec of INSTITUTIONS) {
      const parent = spec.parent ? this.orgs.get(spec.parent) : undefined;
      const hash = await this.instance(
        spec.instance,
        'institution',
        {
          name: spec.name,
          kind: spec.kind,
          description: spec.description,
          ...(parent ? { parent: parent.id } : {}),
          ...(spec.url ? { url: spec.url } : {}),
        },
        { at: FOUNDED_AT, expiresAt: null },
      );
      this.orgs.set(spec.slug, { spec, hash, id: institutionIdForHash(hash) });
    }
  }

  /**
   * Uploads the pictures of the world: real photographs where the seed has them,
   * drawn illustrations in the remaining slots.
   */
  async uploadImages(photos: readonly (SeedPhoto | null)[] = []): Promise<void> {
    const count = Math.max(IMAGE_SPECS.length, photos.length);
    for (let i = 0; i < count; i += 1) {
      const photo = photos[i];
      const spec = IMAGE_SPECS[i % IMAGE_SPECS.length] as (typeof IMAGE_SPECS)[number];
      const file = photo
        ? await this.service.putFile(photo.bytes, photo.mimeType, null)
        : await this.service.putFile(renderImage(spec), 'image/png', null);
      this.images.push({
        hash: file.hash,
        mimeType: file.mimeType,
        size: file.size,
        alt: photo ? photo.alt : spec.alt,
      });
    }
  }

  image(index: number): Media {
    return this.images[index % this.images.length] as Media;
  }
}

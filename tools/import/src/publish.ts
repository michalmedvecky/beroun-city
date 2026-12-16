/**
 * Turns the files in data/import and data/open into records of the connector agent
 * (`city.beroun.content.imported`, `...community.event`, `...geo.place`), signed
 * with the connector's key. Safe to repeat: an item that is already there and has
 * the same content is skipped, a changed one replaces the old (the old is retracted),
 * so nothing is duplicated.
 */
import {
  agentDid,
  canonicalize,
  defaultExpiry,
  RecordTypes,
  toPoint,
  type BodyOf,
  type RecordTypeDefinition,
} from '@beroun/records';
import type { RecordService } from '@beroun/server/tooling';
import { join } from 'node:path';
import { safeDocumentTitle } from './names.js';
import { dataDir, importDir, openDir } from './paths.js';
import { listStores, readStore } from './store.js';
import type { EventItem, ImportedItem, ItemSource, PlaceItem } from './types.js';

export type PublishService = Pick<RecordService, 'now' | 'query' | 'signAs'>;

export interface PublishStats {
  file: string;
  created: number;
  unchanged: number;
  replaced: number;
  skippedExpired: number;
}

const INSTANCE = 'beroun';
const CONNECTOR = agentDid('connector');

type Body = Record<string, unknown>;

function sourceOf(source: ItemSource) {
  return {
    name: source.name,
    url: source.url,
    fetchedAt: source.fetchedAt,
    ...(source.license ? { license: source.license } : {}),
  };
}

export function importedBody(item: ImportedItem): BodyOf<'imported'> {
  // Titles of the official board and of resolutions may carry a name: checked once more here.
  const documentKind = item.kind === 'board' || item.kind === 'resolution';
  const title = documentKind
    ? safeDocumentTitle(item.title, item.kind === 'board' ? 'Dokument úřední desky' : 'Usnesení')
        .title
    : item.title;
  return {
    kind: item.kind,
    title: title.slice(0, 300),
    url: item.url,
    source: sourceOf(item.source),
    ...(item.summary && !documentKind ? { summary: item.summary.slice(0, 1000) } : {}),
    ...(item.text && !documentKind ? { text: item.text.slice(0, 50_000) } : {}),
    ...(item.publishedAt ? { publishedAt: item.publishedAt } : {}),
    lang: 'cs',
  };
}

export function eventBody(item: EventItem): BodyOf<'event'> {
  return {
    title: item.title.slice(0, 200),
    startsAt: item.startsAt,
    ...(item.endsAt ? { endsAt: item.endsAt } : {}),
    ...(item.text ? { text: item.text.slice(0, 5000) } : {}),
    ...(item.placeName ? { place: { name: item.placeName.slice(0, 200) } } : {}),
    source: sourceOf(item.source),
  };
}

export function placeBody(item: PlaceItem): BodyOf<'place'> {
  return {
    name: item.name.slice(0, 200),
    kind: item.kind,
    location: toPoint(item.lat, item.lon),
    ...(item.municipality ? { municipality: item.municipality } : {}),
    ...(item.text ? { text: item.text.slice(0, 5000) } : {}),
    ...(item.url ? { url: item.url } : {}),
    source: sourceOf(item.source),
  };
}

/** What identifies an item between runs, and what counts as a change. */
function identity(typeKey: 'imported' | 'event' | 'place', body: Body): string {
  const source = body.source as { url?: string } | undefined;
  if (typeKey === 'imported') return String(body.url);
  if (typeKey === 'event') return `${source?.url}|${body.startsAt}`;
  return String(source?.url);
}

function signature(body: Body): string {
  const copy = JSON.parse(JSON.stringify(body)) as Body;
  const source = copy.source as Record<string, unknown> | undefined;
  if (source) delete source.fetchedAt;
  return canonicalize(copy);
}

async function existing(service: PublishService, typeKey: 'imported' | 'event' | 'place') {
  const found = new Map<string, { hash: string; body: Body }>();
  let cursor: string | undefined;
  do {
    const page = service.query(
      {
        types: [RecordTypes[typeKey].type],
        author: CONNECTOR,
        limit: 200,
        ...(cursor ? { cursor: Number(cursor) } : {}),
      },
      null,
    );
    for (const item of page.items) {
      const body = item.record.body as Body;
      found.set(identity(typeKey, body), { hash: item.hash, body });
    }
    cursor = page.cursor ?? undefined;
  } while (cursor);
  return found;
}

async function publishItems<K extends 'imported' | 'event' | 'place'>(
  service: PublishService,
  typeKey: K,
  file: string,
  bodies: BodyOf<K>[],
): Promise<PublishStats> {
  const stats: PublishStats = { file, created: 0, unchanged: 0, replaced: 0, skippedExpired: 0 };
  const known = await existing(service, typeKey);
  const now = service.now();
  for (const body of bodies) {
    const key = identity(typeKey, body as Body);
    const old = known.get(key);
    if (old && signature(old.body) === signature(body as Body)) {
      stats.unchanged++;
      continue;
    }
    const expiry = defaultExpiry(
      RecordTypes[typeKey] as unknown as RecordTypeDefinition,
      body,
      new Date(now),
    );
    if (expiry !== null && Date.parse(expiry) <= now) {
      stats.skippedExpired++;
      continue;
    }
    const written = await service.signAs({ agent: 'connector' }, typeKey, body as never, {
      instance: INSTANCE,
    });
    known.set(key, { hash: written.hash, body: body as Body });
    if (old) {
      await service.signAs(
        { agent: 'connector' },
        'retraction',
        { subject: old.hash },
        { instance: INSTANCE },
      );
      stats.replaced++;
    } else stats.created++;
  }
  return stats;
}

/** Publishes everything in `data/import` and `data/open` that becomes records. */
export async function publishImported(
  service: PublishService,
  base = dataDir(),
): Promise<PublishStats[]> {
  const all: PublishStats[] = [];
  for (const dir of [importDir(base), openDir(base)]) {
    for (const file of await listStores(dir)) {
      const store = await readStore<ImportedItem | EventItem | PlaceItem>(file);
      if (!store || store.recordType === 'file') continue;
      const label = join(dir.split('/').at(-1) ?? '', file.split('/').at(-1) ?? '');
      if (store.recordType === 'imported') {
        all.push(
          await publishItems(
            service,
            'imported',
            label,
            (store.items as ImportedItem[]).map(importedBody),
          ),
        );
      } else if (store.recordType === 'event') {
        all.push(
          await publishItems(service, 'event', label, (store.items as EventItem[]).map(eventBody)),
        );
      } else {
        all.push(
          await publishItems(service, 'place', label, (store.items as PlaceItem[]).map(placeBody)),
        );
      }
    }
  }
  return all;
}

/** Kinds of imported content that exist in the files, so that the seed adds placeholders only for the rest. */
export async function importedKindsPresent(base = dataDir()): Promise<Set<string>> {
  const kinds = new Set<string>();
  for (const file of await listStores(importDir(base))) {
    const store = await readStore<ImportedItem>(file);
    if (store?.recordType !== 'imported') continue;
    for (const item of store.items) kinds.add(item.kind);
  }
  return kinds;
}

import { RecordTypes, type BodyOf, type RecordItem } from '@beroun/records';

/** Kinds of imported content (record type `city.beroun.content.imported`). */
export type ImportedKind = BodyOf<'imported'>['kind'];

export interface SourceInfo {
  name: string;
  url: string;
  fetchedAt: string;
  license?: string;
}

/** One piece of imported content, flattened for screens. */
export interface ContentItem {
  hash: string;
  kind: string;
  title: string;
  url: string;
  summary: string;
  text: string;
  publishedAt: string | null;
  source: SourceInfo;
}

/** An event of the calendar (`community.event`), from the platform or imported. */
export interface EventItem {
  hash: string;
  title: string;
  text: string;
  startsAt: string;
  endsAt: string | null;
  place: string;
  source: SourceInfo | null;
  /** Not empty for events meant for one street or group, which the public web does not show. */
  audience: string[];
  instanceName: string;
}

export function toContent(item: RecordItem): ContentItem | null {
  if (item.record.$type !== RecordTypes.imported.type) return null;
  const b = item.record.body as BodyOf<'imported'>;
  return {
    hash: item.hash,
    kind: b.kind,
    title: b.title,
    url: b.url,
    summary: b.summary ?? '',
    text: b.text ?? '',
    publishedAt: b.publishedAt ?? null,
    source: b.source as SourceInfo,
  };
}

export function toEvent(item: RecordItem): EventItem | null {
  if (item.record.$type !== RecordTypes.event.type) return null;
  const b = item.record.body as BodyOf<'event'>;
  const place = (b.place as { name?: string } | undefined)?.name ?? '';
  return {
    hash: item.hash,
    title: b.title,
    text: b.text ?? '',
    startsAt: b.startsAt,
    endsAt: b.endsAt ?? null,
    place,
    source: (b.source as SourceInfo | undefined) ?? null,
    audience: (b.audience as string[] | undefined) ?? [],
    instanceName: item.instanceName,
  };
}

/** Lower case, without diacritics. Same idea as the search of package 07. */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Only links that are safe to put into `href` (http or https). */
export function safeUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : '#';
}

const DATE = new Intl.DateTimeFormat('cs-CZ', {
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
});
const DAY_TIME = new Intl.DateTimeFormat('cs-CZ', {
  weekday: 'short',
  day: 'numeric',
  month: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDate(iso: string | null): string {
  if (!iso || Number.isNaN(Date.parse(iso))) return '';
  return DATE.format(new Date(iso));
}

export function formatEventTime(iso: string): string {
  return Number.isNaN(Date.parse(iso)) ? '' : DAY_TIME.format(new Date(iso));
}

/** Events that have not ended yet, soonest first. */
export function upcoming(events: readonly EventItem[], now: number): EventItem[] {
  return events
    .filter((e) => Date.parse(e.endsAt ?? e.startsAt) + (e.endsAt ? 0 : 3 * 3600_000) >= now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** Newest first; items without a date go last. */
export function newestFirst<T extends { publishedAt: string | null }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
}

/** Splits the imported text into paragraphs for display. */
export function paragraphs(text: string, max = 12): string[] {
  return text
    .split(/\n{1,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, max);
}

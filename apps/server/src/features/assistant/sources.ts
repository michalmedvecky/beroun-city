/**
 * The public material Medvěd answers from: imported content of the town
 * website, public questions with the town hall's answers, calendar events,
 * places and open data (timetables). Everything here is public; nothing from
 * private records, and nothing that names a person (authors are left out).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RecordTypes, type BodyOf, type RecordItem } from '@beroun/records';
import type { RecordService } from '../../records/index.js';

export type SourceKind = 'imported' | 'question' | 'event' | 'place' | 'transport';

export interface SourceDoc {
  /** Stable id: record hash, or `transport:<route>`. */
  id: string;
  kind: SourceKind;
  title: string;
  text: string;
  /** Link to the original page, or to the record in the app (`/app/...`). */
  url: string;
  /** Who published it, e.g. "Web města Beroun", "Radnice (veřejná odpověď)". */
  sourceName: string;
  instance: string;
}

/** Record types the index follows. */
export const SOURCE_TYPES = [
  RecordTypes.imported.type,
  RecordTypes.question.type,
  RecordTypes.answer.type,
  RecordTypes.event.type,
  RecordTypes.place.type,
] as const;

const PAGE = 200;

function allPublic(records: RecordService, type: string, instance: string): RecordItem[] {
  const items: RecordItem[] = [];
  let cursor: number | undefined;
  for (let i = 0; i < 200; i += 1) {
    const page = records.query(
      { types: [type], instances: [instance], limit: PAGE, cursor, order: 'oldest' },
      null,
    );
    items.push(...page.items);
    if (!page.cursor) break;
    cursor = Number(page.cursor);
  }
  return items;
}

function dateWords(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString('cs-CZ', {
    timeZone: 'Europe/Prague',
    weekday: 'long',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function collectRecordSources(records: RecordService, instance: string): SourceDoc[] {
  const docs: SourceDoc[] = [];

  for (const item of allPublic(records, RecordTypes.imported.type, instance)) {
    const body = item.record.body as BodyOf<'imported'>;
    docs.push({
      id: item.hash,
      kind: 'imported',
      title: body.title,
      text: [
        body.summary,
        body.text,
        body.publishedAt ? `Zveřejněno ${dateWords(body.publishedAt)}.` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      url: body.url,
      sourceName: body.source.name,
      instance,
    });
  }

  // Public questions count only with an answer of the town hall: the answer is the knowledge.
  const answers = new Map<string, string[]>();
  for (const item of allPublic(records, RecordTypes.answer.type, instance)) {
    const body = item.record.body as BodyOf<'answer'>;
    if (body.kind && body.kind !== 'answer') continue;
    const list = answers.get(body.subject) ?? [];
    list.push(body.text);
    answers.set(body.subject, list);
  }
  for (const item of allPublic(records, RecordTypes.question.type, instance)) {
    const answer = answers.get(item.hash);
    if (!answer) continue;
    const body = item.record.body as BodyOf<'question'>;
    docs.push({
      id: item.hash,
      kind: 'question',
      title: body.title,
      text: `Dotaz: ${body.text}\nOdpověď radnice: ${answer.join('\n')}`,
      url: `/app/urad/dotaz/${item.hash}`,
      sourceName: 'Veřejný dotaz a odpověď radnice',
      instance,
    });
  }

  for (const item of allPublic(records, RecordTypes.event.type, instance)) {
    if (item.record.visibility !== 'public') continue;
    const body = item.record.body as BodyOf<'event'>;
    docs.push({
      id: item.hash,
      kind: 'event',
      title: body.title,
      text: [
        `Akce začíná ${dateWords(body.startsAt)}${body.endsAt ? `, končí ${dateWords(body.endsAt)}` : ''}.`,
        body.place?.name ? `Místo: ${body.place.name}.` : '',
        body.text ?? '',
      ]
        .filter(Boolean)
        .join('\n'),
      url: body.source?.url ?? `/app/kalendar`,
      sourceName: body.source?.name ?? 'Kalendář akcí v aplikaci',
      instance,
    });
  }

  for (const item of allPublic(records, RecordTypes.place.type, instance)) {
    const body = item.record.body as BodyOf<'place'>;
    docs.push({
      id: item.hash,
      kind: 'place',
      title: body.name,
      text: [
        body.municipality ? `Obec: ${body.municipality}.` : '',
        `Druh místa: ${body.kind}.`,
        body.groups?.length ? `Pro: ${body.groups.join(', ')}.` : '',
        body.text ?? '',
      ]
        .filter(Boolean)
        .join('\n'),
      url: body.url ?? body.source?.url ?? '/pruvodce',
      sourceName: body.source?.name ?? 'Místa v aplikaci',
      instance,
    });
  }
  return docs;
}

interface TransportFile {
  source?: { name: string; url: string };
  items?: {
    stops: { id: string; name: string }[];
    routes: { id: string; shortName: string; longName: string }[];
    departures: { stopId: string; routeId: string; headsign: string }[];
  }[];
}

/** One document per line of public transport from `data/open/transport.json` (PID, CC BY 4.0). */
export function collectTransportSources(dataDir: string | null): SourceDoc[] {
  if (!dataDir) return [];
  const file = join(dataDir, 'open', 'transport.json');
  if (!existsSync(file)) return [];
  let content: TransportFile;
  try {
    content = JSON.parse(readFileSync(file, 'utf8')) as TransportFile;
  } catch {
    return [];
  }
  const transport = content.items?.[0];
  if (!transport) return [];
  const stopName = new Map(transport.stops.map((s) => [s.id, s.name]));
  const byRoute = new Map<string, { stops: Set<string>; headsigns: Set<string> }>();
  for (const d of transport.departures) {
    const entry = byRoute.get(d.routeId) ?? { stops: new Set(), headsigns: new Set() };
    const name = stopName.get(d.stopId);
    if (name) entry.stops.add(name);
    if (d.headsign) entry.headsigns.add(d.headsign);
    byRoute.set(d.routeId, entry);
  }
  const source = content.source ?? {
    name: 'PID, jízdní řády (CC BY 4.0)',
    url: 'https://pid.cz/o-systemu/opendata/',
  };
  return transport.routes.map((route) => {
    const entry = byRoute.get(route.id);
    return {
      id: `transport:${route.id}`,
      kind: 'transport' as const,
      title: `Linka ${route.shortName}${route.longName ? `: ${route.longName}` : ''}`,
      text: [
        entry?.stops.size
          ? `Zastávky v okolí Berouna: ${[...entry.stops].slice(0, 40).join(', ')}.`
          : '',
        entry?.headsigns.size ? `Směry: ${[...entry.headsigns].slice(0, 20).join(', ')}.` : '',
        'Spoj, vlak, autobus, jízdní řád, odjezdy.',
      ]
        .filter(Boolean)
        .join('\n'),
      url: source.url,
      sourceName: source.name,
      instance: 'beroun',
    };
  });
}

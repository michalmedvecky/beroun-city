import { RecordTypes, type RecordItem } from '@beroun/records';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { recordsClient } from '../../records/client';
import { officeApi, type Department, type SpeedRow } from '../office/api';
import {
  fold,
  newestFirst,
  toContent,
  toEvent,
  upcoming,
  type ContentItem,
  type EventItem,
} from './model';
import { SearchIndex, type SearchDoc } from './search';
import { STATIC_DOCS } from './staticDocs';

/** The city web shows the instance of the town. */
export const CITY_INSTANCE = 'beroun';
const PAGE = 200;
const MAX_PAGES = 15;

export interface Institution {
  id: string;
  name: string;
  kind: string;
  description: string | null;
}

export interface CityData {
  loaded: boolean;
  error: string | null;
  content: ContentItem[];
  events: EventItem[];
  departments: Department[];
  institutions: Institution[];
  speed: SpeedRow[];
  questions: { hash: string; title: string; text: string }[];
  byKind: (kind: string) => ContentItem[];
  index: SearchIndex;
}

const Context = createContext<CityData | null>(null);

async function loadAll(type: string): Promise<RecordItem[]> {
  const all: RecordItem[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await recordsClient.query({
      type,
      instance: CITY_INSTANCE,
      limit: PAGE,
      cursor,
    });
    all.push(...result.items);
    if (!result.cursor) break;
    cursor = result.cursor;
  }
  return all;
}

function mergeItems(current: RecordItem[], incoming: RecordItem[]): RecordItem[] {
  const seen = new Set(current.map((i) => i.hash));
  const fresh = incoming.filter((i) => !seen.has(i.hash));
  return fresh.length ? [...fresh, ...current] : current;
}

/** Fetches JSON, `null` when it fails (the screen then shows what it has). */
async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { credentials: 'same-origin' });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Reads imported content, events and public questions once, then follows new records live. */
export function CityDataProvider({ children }: { children: ReactNode }) {
  const [imported, setImported] = useState<RecordItem[]>([]);
  const [events, setEvents] = useState<RecordItem[]>([]);
  const [questions, setQuestions] = useState<RecordItem[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [speed, setSpeed] = useState<SpeedRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const stops: (() => void)[] = [];
    void Promise.all([
      loadAll(RecordTypes.imported.type),
      loadAll(RecordTypes.event.type),
      recordsClient
        .query({ type: RecordTypes.question.type, instance: CITY_INSTANCE, limit: PAGE })
        .then((r) => r.items)
        .catch(() => [] as RecordItem[]),
      officeApi
        .departments(CITY_INSTANCE)
        .then((r) => r.departments)
        .catch(() => [] as Department[]),
      getJson<{ institutions: Institution[] }>(
        `/api/identity/institutions?instance=${CITY_INSTANCE}`,
      ),
      officeApi
        .speed(CITY_INSTANCE)
        .then((r) => r.departments)
        .catch(() => [] as SpeedRow[]),
    ])
      .then(([imp, ev, qs, deps, inst, sp]) => {
        if (!active) return;
        setImported((cur) => mergeItems(cur, imp));
        setEvents((cur) => mergeItems(cur, ev));
        setQuestions((cur) => mergeItems(cur, qs));
        setDepartments(deps);
        setInstitutions(inst?.institutions ?? []);
        setSpeed(sp);
        setLoaded(true);
      })
      .catch((e: unknown) => {
        if (!active) return;
        setError(e instanceof Error ? e.message : 'Obsah se nepodařilo načíst.');
        setLoaded(true);
      });
    for (const [type, set] of [
      [RecordTypes.imported.type, setImported],
      [RecordTypes.event.type, setEvents],
      [RecordTypes.question.type, setQuestions],
    ] as const) {
      stops.push(
        recordsClient.subscribe({ type, instance: CITY_INSTANCE }, (item) =>
          set((cur) => mergeItems(cur, [item])),
        ),
      );
    }
    // Answer speed changes slowly; read it again now and then.
    const timer = window.setInterval(() => {
      void officeApi
        .speed(CITY_INSTANCE)
        .then((r) => active && setSpeed(r.departments))
        .catch(() => undefined);
    }, 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
      stops.forEach((stop) => stop());
    };
  }, []);

  const value = useMemo<CityData>(() => {
    const content = imported.flatMap((i) => toContent(i) ?? []);
    const evs = events.flatMap((i) => toEvent(i) ?? []).filter((e) => e.audience.length === 0);
    const qs = questions.map((i) => {
      const b = i.record.body as { title: string; text: string };
      return { hash: i.hash, title: b.title, text: b.text };
    });
    const byKindMap = new Map<string, ContentItem[]>();
    for (const item of content) {
      byKindMap.set(item.kind, [...(byKindMap.get(item.kind) ?? []), item]);
    }
    const docs: SearchDoc[] = [...STATIC_DOCS];
    for (const c of content) {
      if (c.kind === 'resolution' || c.kind === 'board' || c.kind === 'openData') continue;
      const kind =
        c.kind === 'lifeSituation' || c.kind === 'form' || c.kind === 'contact' || c.kind === 'news'
          ? c.kind
          : 'page';
      docs.push({
        id: `c:${c.hash}`,
        kind,
        title: c.title,
        snippet: c.summary,
        body: c.text.slice(0, 3000),
        to: `/p/${c.hash}`,
      });
    }
    for (const e of evs) {
      docs.push({
        id: `e:${e.hash}`,
        kind: 'event',
        title: e.title,
        snippet: [e.place, e.text].filter(Boolean).join('. '),
        to: `/akce/${e.hash}`,
      });
    }
    for (const q of qs) {
      docs.push({
        id: `q:${q.hash}`,
        kind: 'question',
        title: q.title,
        snippet: q.text.slice(0, 160),
        to: `/app/urad/dotaz/${q.hash}`,
      });
    }
    for (const d of departments) {
      docs.push({
        id: `d:${d.id}`,
        kind: 'department',
        title: d.name,
        snippet: d.description ?? '',
        to: `/urad#${d.id}`,
      });
    }
    return {
      loaded,
      error,
      content,
      events: evs,
      departments,
      institutions,
      speed,
      questions: qs,
      byKind: (kind) => newestFirst(byKindMap.get(kind) ?? []),
      index: new SearchIndex(docs),
    };
  }, [imported, events, questions, departments, institutions, speed, loaded, error]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useCityData(): CityData {
  const value = useContext(Context);
  if (!value) throw new Error('useCityData needs CityDataProvider.');
  return value;
}

export function useUpcomingEvents(): EventItem[] {
  const { events } = useCityData();
  const [now] = useState(() => Date.now());
  return useMemo(() => upcoming(events, now), [events, now]);
}

/** Finds the contact record that belongs to a department by name. */
export function contactFor(
  contacts: readonly ContentItem[],
  department: { name: string },
): ContentItem | undefined {
  const name = fold(department.name);
  return contacts.find((c) => {
    const t = fold(c.title);
    return t.includes(name) || name.includes(t.replace(/^ukazkovy kontakt:\s*/, ''));
  });
}

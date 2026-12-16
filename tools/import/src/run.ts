/**
 * The sources, one function each. Every source writes a file into data/import
 * or data/open (never into git) and returns how many items it took.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  CITY_MIN_GAP_MS,
  CITY_ORIGIN,
  CityClient,
  launchChromium,
  RobotsError,
  type PageOpener,
} from './city.js';
import { PoliteHttp, type FetchLike } from './http.js';
import { importDir, openDir } from './paths.js';
import { mergeByKey, readStore, writeStore } from './store.js';
import { parseCityCalendar } from './sources/calendar.js';
import { parseDocumentList } from './sources/documents.js';
import { DEFAULT_STOP_PREFIXES, readGtfs } from './sources/gtfs.js';
import { fetchLiveDepartures } from './sources/golemio.js';
import { fetchContracts, HLIDAC_LICENSE } from './sources/hlidac.js';
import { parseIcal } from './sources/ical.js';
import { csvFromBytes, parseRuianCsv } from './sources/ruian.js';
import {
  DEFAULT_OVERPASS,
  OSM_GROUPS,
  OSM_LICENSE,
  osmToPlaces,
  overpassQuery,
} from './sources/osm.js';
import { extractPage } from './sources/pages.js';
import { parseFeed } from './sources/rss.js';
import { Throttle, realClock, type Clock } from './throttle.js';
import type { EventItem, ImportedItem, ItemSource, PlaceItem } from './types.js';

export const SOURCE_NAMES = [
  'news',
  'calendar',
  'pages',
  'resolutions',
  'board',
  'museum',
  'transport',
  'live',
  'addresses',
  'places',
  'contracts',
] as const;
export type SourceName = (typeof SOURCE_NAMES)[number];

export interface RunContext {
  base: string;
  env: NodeJS.ProcessEnv;
  args: { max?: number; urls?: string; ruianFile?: string };
  clock?: Clock;
  fetchImpl?: FetchLike;
  openBrowser?: () => Promise<PageOpener>;
  log: (message: string) => void;
}

export interface SourceResult {
  source: SourceName;
  status: 'done' | 'skipped' | 'failed';
  items: number;
  note: string;
}

const MUSEUM_HOME = 'http://muzeum-beroun.cz/';
const MUSEUM_RSS = 'http://muzeum-beroun.cz/?feed=rss2';
const RESOLUTIONS_URL = `${CITY_ORIGIN}/mesto-a-urad/rada-a-zastupitelstvo-mesta/usneseni/`;
const CITY_SOURCE = 'Web města Beroun';

function userAgent(env: NodeJS.ProcessEnv) {
  return env.IMPORT_USER_AGENT || undefined;
}

class Runner {
  private cityClient: CityClient | null = null;
  private readonly https = new Map<string, PoliteHttp>();

  constructor(private readonly ctx: RunContext) {}

  http(host: string, gapMs: number): PoliteHttp {
    let http = this.https.get(host);
    if (!http) {
      http = new PoliteHttp({
        throttle: new Throttle(gapMs, this.ctx.clock ?? realClock),
        fetchImpl: this.ctx.fetchImpl,
        userAgent: userAgent(this.ctx.env),
      });
      this.https.set(host, http);
    }
    return http;
  }

  city(withBrowser: boolean): Promise<CityClient> | CityClient {
    if (this.cityClient) return this.cityClient;
    const http = this.http('city', CITY_MIN_GAP_MS);
    const make = (opener: PageOpener | null) => (this.cityClient = new CityClient(http, opener));
    if (!withBrowser) return make(null);
    return (this.ctx.openBrowser ?? (() => launchChromium(this.ctx.env)))().then(make);
  }

  async close() {
    await this.cityClient?.close();
  }

  private file(dir: 'import' | 'open', name: string) {
    return join(
      dir === 'import' ? importDir(this.ctx.base) : openDir(this.ctx.base),
      `${name}.json`,
    );
  }

  private async saveItems<T>(
    dir: 'import' | 'open',
    name: string,
    recordType: 'imported' | 'event' | 'place',
    fresh: T[],
    key: (item: T) => string,
  ) {
    const file = this.file(dir, name);
    const old = await readStore<T>(file);
    const merged = mergeByKey(old?.items ?? [], fresh, key);
    await writeStore(file, name, recordType, merged);
    return merged.length;
  }

  // ------------------------------------------------------------ town website

  async news(): Promise<SourceResult> {
    const city = (await this.city(false)) as CityClient;
    const xml = await city.text(`${CITY_ORIGIN}/api/rss/`);
    const items = parseFeed(xml, {
      sourceName: CITY_SOURCE,
      fetchedAt: new Date().toISOString(),
      limit: 100,
    });
    const total = await this.saveItems<ImportedItem>(
      'import',
      'news',
      'imported',
      items,
      (i) => i.url,
    );
    return {
      source: 'news',
      status: 'done',
      items: items.length,
      note: `v souboru celkem ${total}`,
    };
  }

  async calendar(): Promise<SourceResult> {
    const city = (await this.city(true)) as CityClient;
    const url = this.ctx.env.IMPORT_CALENDAR_URL || `${CITY_ORIGIN}/kalendar-akci/`;
    const page = await city.page(url);
    if (!page)
      return {
        source: 'calendar',
        status: 'skipped',
        items: 0,
        note: `robots.txt zakazuje ${url}`,
      };
    const items = parseCityCalendar(page.html, {
      baseUrl: page.finalUrl,
      sourceName: CITY_SOURCE,
      fetchedAt: new Date().toISOString(),
    });
    if (!items.length)
      return {
        source: 'calendar',
        status: 'failed',
        items: 0,
        note: 'Na stránce jsem nenašel žádné akce. Struktura stránky se nejspíš liší od očekávané, viz README.',
      };
    const total = await this.saveItems<EventItem>(
      'import',
      'calendar',
      'event',
      items,
      (e) => `${e.url}|${e.startsAt}`,
    );
    return {
      source: 'calendar',
      status: 'done',
      items: items.length,
      note: `v souboru celkem ${total}`,
    };
  }

  async pages(): Promise<SourceResult> {
    const city = (await this.city(true)) as CityClient;
    const max = this.ctx.args.max ?? 30;
    let urls: string[];
    if (this.ctx.args.urls) {
      urls = (await readFile(this.ctx.args.urls, 'utf8'))
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('#'));
    } else {
      const include = (this.ctx.env.IMPORT_PAGE_INCLUDE || '/mesto-a-urad/')
        .split(',')
        .map((p) => p.trim());
      urls = (await city.sitemapUrls()).filter((u) =>
        include.some((p) => new URL(u).pathname.includes(p)),
      );
    }
    urls = urls.slice(0, max);
    const items: ImportedItem[] = [];
    let redacted = 0;
    let refused = 0;
    for (const url of urls) {
      const page = await city.page(url);
      if (!page) {
        refused++;
        continue;
      }
      const extracted = extractPage(page.html, {
        url: page.finalUrl,
        sourceName: CITY_SOURCE,
        fetchedAt: new Date().toISOString(),
      });
      if (!extracted) continue;
      redacted += extracted.redacted;
      items.push(extracted.item);
      this.ctx.log(`  stránka ${items.length}/${urls.length}: ${url}`);
    }
    const total = await this.saveItems<ImportedItem>(
      'import',
      'pages',
      'imported',
      items,
      (i) => i.url,
    );
    return {
      source: 'pages',
      status: 'done',
      items: items.length,
      note: `v souboru celkem ${total}, zakázáno robots.txt: ${refused}, vynechaných jmen: ${redacted}`,
    };
  }

  private async documents(
    kind: 'resolution' | 'board',
    url: string | undefined,
  ): Promise<SourceResult> {
    const source = kind === 'resolution' ? 'resolutions' : 'board';
    if (!url) {
      return {
        source,
        status: 'skipped',
        items: 0,
        note: 'Adresa úřední desky není nastavená (IMPORT_BOARD_URL). Podle průzkumu ji robots.txt webu města zakazuje, bez dohody s městem se nebere.',
      };
    }
    const city = (await this.city(true)) as CityClient;
    const maxPages = this.ctx.args.max ?? 3;
    const items: ImportedItem[] = [];
    let next: string | null = url;
    let redacted = 0;
    for (let n = 0; next && n < maxPages; n++) {
      const page = await city.page(next);
      if (!page)
        return {
          source,
          status: items.length ? 'done' : 'skipped',
          items: items.length,
          note: `robots.txt zakazuje ${next}`,
        };
      const list = parseDocumentList(page.html, {
        kind,
        baseUrl: page.finalUrl,
        sourceName: CITY_SOURCE,
        fetchedAt: new Date().toISOString(),
        fallbackTitle: kind === 'resolution' ? 'Usnesení' : 'Dokument úřední desky',
      });
      items.push(...list.items);
      redacted += list.redacted;
      next = list.nextUrl;
    }
    const total = await this.saveItems<ImportedItem>(
      'import',
      source,
      'imported',
      items,
      (i) => i.url,
    );
    return {
      source,
      status: 'done',
      items: items.length,
      note: `v souboru celkem ${total}, jen název, datum a odkaz; nahrazených názvů: ${redacted}`,
    };
  }

  resolutions() {
    return this.documents('resolution', this.ctx.env.IMPORT_RESOLUTIONS_URL || RESOLUTIONS_URL);
  }

  board() {
    return this.documents('board', this.ctx.env.IMPORT_BOARD_URL);
  }

  // ------------------------------------------------------------ museum

  async museum(): Promise<SourceResult> {
    const http = this.http('museum', CITY_MIN_GAP_MS);
    let icalUrl = this.ctx.env.MUSEUM_ICAL_URL;
    if (!icalUrl) {
      // The research saw the iCal link in the footer of the museum's page, but not its address.
      const home = await http.text(MUSEUM_HOME);
      const link = /href=["']([^"']*(?:\.ics|ical|webcal)[^"']*)["']/i.exec(home)?.[1];
      icalUrl = link
        ? new URL(link.replace(/^webcal:/i, 'https:'), MUSEUM_HOME).toString()
        : undefined;
    }
    const fetchedAt = new Date().toISOString();
    const license = 'veřejný kalendář muzea, licence neuvedena';
    if (icalUrl) {
      const events = parseIcal(await http.text(icalUrl), {
        sourceName: 'Muzeum Českého krasu',
        sourceUrl: icalUrl,
        fetchedAt,
        license,
      });
      const total = await this.saveItems<EventItem>(
        'import',
        'museum',
        'event',
        events,
        (e) => `${e.source.url}|${e.startsAt}`,
      );
      return {
        source: 'museum',
        status: 'done',
        items: events.length,
        note: `iCal ${icalUrl}, v souboru celkem ${total}`,
      };
    }
    // Fallback: the RSS has news of the museum, not events; kept as news with the link.
    const feed = parseFeed(await http.text(MUSEUM_RSS), {
      sourceName: 'Muzeum Českého krasu',
      fetchedAt,
      license,
      limit: 30,
    });
    const total = await this.saveItems<ImportedItem>(
      'import',
      'museum-news',
      'imported',
      feed,
      (i) => i.url,
    );
    return {
      source: 'museum',
      status: 'done',
      items: feed.length,
      note: `adresu iCal jsem nenašel (nastav MUSEUM_ICAL_URL), vzal jsem RSS, v souboru celkem ${total}`,
    };
  }

  // ------------------------------------------------------------ open data

  async transport(): Promise<SourceResult> {
    const url = this.ctx.env.PID_GTFS_URL || 'https://data.pid.cz/PID_GTFS.zip';
    const bytes = await this.http('pid', 1000).bytes(url);
    const prefixes = this.ctx.env.PID_STOP_PREFIXES
      ? this.ctx.env.PID_STOP_PREFIXES.split(',').map((s) => s.trim())
      : DEFAULT_STOP_PREFIXES;
    const transport = readGtfs(bytes, { stopPrefixes: prefixes });
    const source: ItemSource = {
      name: 'Pražská integrovaná doprava (PID), jízdní řády GTFS',
      url: 'https://pid.cz/o-systemu/opendata/',
      fetchedAt: new Date().toISOString(),
      license: 'CC BY 4.0',
    };
    await writeStore(
      this.file('open', 'transport'),
      'transport',
      'file',
      [transport],
      source.fetchedAt,
      source,
    );
    return {
      source: 'transport',
      status: 'done',
      items: transport.departures.length,
      note: `${transport.stops.length} zastávek, ${transport.routes.length} linek`,
    };
  }

  async live(): Promise<SourceResult> {
    const key = this.ctx.env.GOLEMIO_API_KEY;
    if (!key)
      return {
        source: 'live',
        status: 'skipped',
        items: 0,
        note: 'Chybí GOLEMIO_API_KEY (klíč je zdarma na api.golemio.cz). Bez něj jsou živé odjezdy naoko.',
      };
    const names = (this.ctx.env.GOLEMIO_STOPS || 'Beroun,Králův Dvůr,Karlštejn')
      .split(',')
      .map((s) => s.trim());
    const departures = await fetchLiveDepartures(this.http('golemio', 1000), key, names);
    const source: ItemSource = {
      name: 'Golemio, Pražská integrovaná doprava',
      url: 'https://api.golemio.cz/',
      fetchedAt: new Date().toISOString(),
    };
    await writeStore(
      this.file('open', 'live-departures'),
      'live-departures',
      'file',
      departures,
      source.fetchedAt,
      source,
    );
    return {
      source: 'live',
      status: 'done',
      items: departures.length,
      note: 'snímek odjezdů, není to stálý proud',
    };
  }

  async addresses(): Promise<SourceResult> {
    const fetchedAt = new Date().toISOString();
    const file = this.ctx.args.ruianFile;
    const url = this.ctx.env.RUIAN_CSV_URL;
    if (!file && !url) {
      return {
        source: 'addresses',
        status: 'skipped',
        items: 0,
        note: 'Zadej stažený soubor z RÚIAN (--ruian-file) nebo adresu v RUIAN_CSV_URL, viz README.',
      };
    }
    const bytes = file
      ? new Uint8Array(await readFile(file))
      : await this.http('cuzk', 1000).bytes(url as string);
    const addresses = parseRuianCsv(csvFromBytes(bytes), {
      municipality: this.ctx.env.RUIAN_MUNICIPALITY || 'Beroun',
    });
    const source: ItemSource = {
      name: 'ČÚZK, RÚIAN',
      url: 'https://www.cuzk.gov.cz/ruian/RUIAN.aspx',
      fetchedAt,
      license: 'CC BY 4.0, ČÚZK',
    };
    await writeStore(
      this.file('open', 'addresses'),
      'addresses',
      'file',
      addresses,
      fetchedAt,
      source,
    );
    return {
      source: 'addresses',
      status: 'done',
      items: addresses.length,
      note: 'souřadnice převedeny ze S-JTSK',
    };
  }

  async places(): Promise<SourceResult> {
    const endpoint = this.ctx.env.OVERPASS_URL || DEFAULT_OVERPASS;
    const http = this.http('overpass', 5000);
    const fetchedAt = new Date().toISOString();
    const places: PlaceItem[] = [];
    for (const group of OSM_GROUPS) {
      const answer = await http.json<unknown>(
        `${endpoint}?data=${encodeURIComponent(overpassQuery(group))}`,
      );
      const found = osmToPlaces(answer, group, fetchedAt);
      this.ctx.log(`  OpenStreetMap ${group.id}: ${found.length}`);
      places.push(...found);
    }
    const total = await this.saveItems<PlaceItem>(
      'open',
      'places',
      'place',
      places,
      (p) => p.source.url,
    );
    return {
      source: 'places',
      status: 'done',
      items: places.length,
      note: `v souboru celkem ${total}, licence ${OSM_LICENSE}`,
    };
  }

  async contracts(): Promise<SourceResult> {
    const key = this.ctx.env.HLIDAC_API_KEY;
    if (!key)
      return {
        source: 'contracts',
        status: 'skipped',
        items: 0,
        note: 'Chybí HLIDAC_API_KEY (klíč dá Hlídač státu). Bez něj nejsou smlouvy v demu.',
      };
    const { items, dropped } = await fetchContracts(this.http('hlidac', 1000), key);
    const total = await this.saveItems<ImportedItem>(
      'open',
      'contracts',
      'imported',
      items,
      (i) => i.url,
    );
    return {
      source: 'contracts',
      status: 'done',
      items: items.length,
      note: `v souboru celkem ${total}, vynecháno bez odkazu nebo s fyzickou osobou: ${dropped}, licence ${HLIDAC_LICENSE}`,
    };
  }
}

export async function runSources(
  names: readonly SourceName[],
  ctx: RunContext,
): Promise<SourceResult[]> {
  const runner = new Runner(ctx);
  const results: SourceResult[] = [];
  try {
    // One after another, never in parallel.
    for (const name of names) {
      ctx.log(`Zdroj ${name}…`);
      try {
        results.push(await runner[name]());
      } catch (error) {
        const refused = error instanceof RobotsError;
        results.push({
          source: name,
          status: refused ? 'skipped' : 'failed',
          items: 0,
          note: error instanceof Error ? error.message : String(error),
        });
      }
      const last = results.at(-1) as SourceResult;
      ctx.log(`  ${last.status}: ${last.items} položek. ${last.note}`);
    }
  } finally {
    await runner.close();
  }
  return results;
}

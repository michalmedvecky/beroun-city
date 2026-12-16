/**
 * Tests of the importer on small samples written for these tests. No page or
 * text of the town website is copied here; the people in them are made up.
 */
import { strToU8, zipSync } from 'fflate';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { CityClient, RobotsError, type PageOpener } from './city.js';
import { findProblems } from './check-data.js';
import { PoliteHttp } from './http.js';
import { looksLikePersonName, redactNames, safeDocumentTitle } from './names.js';
import { parseRobots } from './robots.js';
import { parseCityCalendar } from './sources/calendar.js';
import { parseDocumentList } from './sources/documents.js';
import { parseDepartureBoards } from './sources/golemio.js';
import { readGtfs } from './sources/gtfs.js';
import { contractsToItems } from './sources/hlidac.js';
import { parseIcal } from './sources/ical.js';
import { krovakForward, krovakInverse, sjtskToWgs84 } from './sources/krovak.js';
import { OSM_GROUPS, osmToPlaces } from './sources/osm.js';
import { extractPage } from './sources/pages.js';
import { parseFeed } from './sources/rss.js';
import { csvFromBytes, parseRuianCsv } from './sources/ruian.js';
import { Throttle, type Clock } from './throttle.js';
import { readStore, writeStore } from './store.js';
import { SENTINEL } from './types.js';

/** A clock where sleeping moves time forward and costs nothing. */
function fakeClock(): Clock & { time: number } {
  const clock = {
    time: 1_000_000,
    now: () => clock.time,
    sleep: async (ms: number) => {
      clock.time += ms;
    },
  };
  return clock;
}

const FETCHED = '2026-12-16T10:00:00.000Z';

describe('rozestupy a souběh', () => {
  it('drží rozestup nejméně tři vteřiny a nikdy neběží souběžně', async () => {
    const clock = fakeClock();
    const throttle = new Throttle(3000, clock);
    const starts: number[] = [];
    const ends: number[] = [];
    const task = (n: number) => async () => {
      starts.push(clock.now());
      clock.time += 200 + n * 10; // the request itself takes time
      ends.push(clock.now());
      return n;
    };
    // Ten requests asked for at the same moment.
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) => throttle.run(task(i))));
    expect(results).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(throttle.maxConcurrent).toBe(1);
    for (let i = 1; i < starts.length; i++) {
      expect((starts[i] as number) - (ends[i - 1] as number)).toBeGreaterThanOrEqual(3000);
    }
  });

  it('chyba jednoho požadavku nezastaví další', async () => {
    const throttle = new Throttle(10, fakeClock());
    await expect(throttle.run(async () => Promise.reject(new Error('selhalo')))).rejects.toThrow(
      'selhalo',
    );
    await expect(throttle.run(async () => 'dál')).resolves.toBe('dál');
  });

  it('klient webu města: robots.txt nejdřív, zakázané stránky nečte, rozestup platí i pro prohlížeč', async () => {
    const clock = fakeClock();
    const asked: { url: string; at: number }[] = [];
    const fetchImpl = async (url: string) => {
      asked.push({ url, at: clock.now() });
      if (url.endsWith('/robots.txt')) {
        return new Response('User-agent: *\nDisallow: /organizace/\nCrawl-delay: 5\n');
      }
      return new Response('<rss></rss>');
    };
    const opened: { url: string; at: number }[] = [];
    const opener: PageOpener = {
      open: async (url) => {
        opened.push({ url, at: clock.now() });
        return { html: '<html></html>', finalUrl: url };
      },
      close: async () => undefined,
    };
    const http = new PoliteHttp({ throttle: new Throttle(3000, clock), fetchImpl });
    const city = new CityClient(http, opener, 'https://city.example');
    const [a, b, c] = await Promise.all([
      city.page('https://city.example/odbory/'),
      city.page('https://city.example/organizace/skoly/'),
      city.page('https://city.example/zivotni-situace/'),
    ]);
    expect(a?.finalUrl).toBe('https://city.example/odbory/');
    expect(b).toBeNull();
    expect(c).not.toBeNull();
    expect(opened.map((o) => o.url)).toEqual([
      'https://city.example/odbory/',
      'https://city.example/zivotni-situace/',
    ]);
    expect(asked[0]?.url).toBe('https://city.example/robots.txt');
    // robots.txt asked for 5 s: that wins over the 3 s default.
    expect(city.throttle.gap).toBe(5000);
    const times = [...asked.map((x) => x.at), ...opened.map((x) => x.at)].sort((x, y) => x - y);
    for (let i = 1; i < times.length; i++)
      expect((times[i] as number) - (times[i - 1] as number)).toBeGreaterThanOrEqual(3000);
    expect(city.throttle.maxConcurrent).toBe(1);
  });

  it('když robots.txt nejde přečíst, web se nečte', async () => {
    const http = new PoliteHttp({
      throttle: new Throttle(0, fakeClock()),
      fetchImpl: async () => new Response('', { status: 503 }),
    });
    const city = new CityClient(http, null, 'https://city.example');
    await expect(city.text('https://city.example/api/rss/')).rejects.toBeInstanceOf(RobotsError);
  });
});

describe('robots.txt', () => {
  const robots = parseRobots(
    [
      'User-agent: Nějaký',
      'Disallow: /',
      '',
      'User-agent: *',
      'Disallow: /pro-turisty/',
      'Disallow: /*.pdf$',
      'Allow: /pro-turisty/verejne/',
      'Crawl-Delay: 3',
      'Sitemap: https://x.example/sitemap.xml',
    ].join('\n'),
  );
  it('platí skupina pro všechny, nejdelší pravidlo vyhrává', () => {
    expect(robots.allows('/api/rss/')).toBe(true);
    expect(robots.allows('/pro-turisty/hrady/')).toBe(false);
    expect(robots.allows('/pro-turisty/verejne/a')).toBe(true);
    expect(robots.allows('/dokument.pdf')).toBe(false);
    expect(robots.allows('/dokument.pdf?x=1')).toBe(true);
    expect(robots.crawlDelay).toBe(3);
    expect(robots.sitemaps).toEqual(['https://x.example/sitemap.xml']);
  });
});

describe('aktuality z RSS', () => {
  const xml = `<?xml version="1.0"?><rss version="2.0"><channel><title>Ukázkový web</title>
    <item><title>Ukázková aktualita</title><link>https://example.org/a/1</link><description>&lt;p&gt;Krátký perex &amp;amp; odkaz.&lt;/p&gt;</description><pubDate>Tue, 15 Dec 2026 08:00:00 +0100</pubDate></item>
    <item><title>Bez odkazu</title></item>
    <item><title>Druhá</title><link>https://example.org/a/2</link></item></channel></rss>`;
  it('vezme název, perex, datum a odkaz; u každé položky je zdroj a čas převzetí', () => {
    const items = parseFeed(xml, { sourceName: 'Ukázkový web', fetchedAt: FETCHED });
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      kind: 'news',
      title: 'Ukázková aktualita',
      url: 'https://example.org/a/1',
      summary: 'Krátký perex & odkaz.',
      publishedAt: '2026-12-15T07:00:00.000Z',
    });
    for (const item of items)
      expect(item.source).toMatchObject({ url: item.url, fetchedAt: FETCHED });
  });
});

describe('kalendář akcí', () => {
  it('čte schema.org Event', () => {
    const html = `<script type="application/ld+json">{"@type":"Event","name":"Ukázkový koncert","startDate":"2026-12-20T18:00:00+01:00","endDate":"2026-12-20T20:00:00+01:00","url":"/akce/koncert","location":{"name":"Ukázkový sál"}}</script>`;
    const [event] = parseCityCalendar(html, {
      baseUrl: 'https://example.org/kalendar/',
      sourceName: 'Ukázka',
      fetchedAt: FETCHED,
    });
    expect(event).toMatchObject({
      title: 'Ukázkový koncert',
      startsAt: '2026-12-20T17:00:00.000Z',
      endsAt: '2026-12-20T19:00:00.000Z',
      placeName: 'Ukázkový sál',
      url: 'https://example.org/akce/koncert',
    });
  });
  it('jinak čte karty s <time datetime>', () => {
    const html = `<ul><li class="card"><time datetime="2026-12-21T17:30">21. 12.</time><h3><a href="/akce/beseda">Ukázková beseda</a></h3><span class="misto">Knihovna</span></li></ul>`;
    const [event] = parseCityCalendar(html, {
      baseUrl: 'https://example.org/kalendar/',
      sourceName: 'Ukázka',
      fetchedAt: FETCHED,
    });
    expect(event).toMatchObject({
      title: 'Ukázková beseda',
      startsAt: '2026-12-21T16:30:00.000Z',
      placeName: 'Knihovna',
    });
  });
});

describe('jména lidí', () => {
  it('pozná jména, tituly a osobní e-maily, instituce nechá', () => {
    for (const title of [
      'Oznámení pro Boženu Vzorkovou',
      'Rozhodnutí ve věci žádosti Ing. Zástupného',
      'Veřejná vyhláška: Jindřich Pokusný, Beroun',
      'Smlouva s paní Příkladnou',
      'Pokusný Vilém, stavba garáže',
    ]) {
      expect(looksLikePersonName(title), title).toBe(true);
    }
    for (const title of [
      'Usnesení 2. schůze Rady města konané dne 9. 12. 2026',
      'Rozpočet města na rok 2027',
      'Veřejná vyhláška o dopravním značení',
      'Zastupitelstvo města Beroun',
    ]) {
      expect(looksLikePersonName(title), title).toBe(false);
    }
  });
  it('název s jménem nahradí obecným', () => {
    expect(safeDocumentTitle('Oznámení pro Boženu Vzorkovou', 'Dokument úřední desky')).toEqual({
      title: 'Dokument úřední desky',
      redacted: true,
    });
    expect(safeDocumentTitle('Rozpočet města na rok 2027', 'x')).toEqual({
      title: 'Rozpočet města na rok 2027',
      redacted: false,
    });
  });
  it('v textu přepíše jména a osobní e-maily, funkční kontakty nechá', () => {
    const { text, redacted } = redactNames(
      'Vedoucí odboru: Ing. Božena Vzorková, tel. 311 000 000, bozena.vzorkova@example.org, podatelna@example.org',
    );
    expect(text).not.toContain('Vzorková');
    expect(text).not.toContain('bozena.vzorkova');
    expect(text).toContain('podatelna@example.org');
    expect(text).toContain('311 000 000');
    expect(redacted).toBeGreaterThan(0);
  });
});

describe('úřední deska a usnesení: jen název, datum a odkaz', () => {
  const html = `<table>
    <tr><td><a href="/dokumenty/usneseni-1.pdf">Usnesení 2. schůze Rady města</a></td><td>11. 12. 2026</td></tr>
    <tr><td><a href="/dokumenty/oznameni.pdf">Oznámení pro Boženu Vzorkovou</a></td><td>10. 12. 2026</td></tr></table>
    <a rel="next" href="?strana=2">Další</a>`;
  it('titulek se jménem se nahradí, text se neberou, najde se další strana', () => {
    const list = parseDocumentList(html, {
      kind: 'board',
      baseUrl: 'https://example.org/deska/',
      sourceName: 'Ukázka',
      fetchedAt: FETCHED,
      fallbackTitle: 'Dokument úřední desky',
    });
    expect(list.items.map((i) => i.title)).toEqual([
      'Usnesení 2. schůze Rady města',
      'Dokument úřední desky',
    ]);
    expect(list.items[0]).toMatchObject({
      url: 'https://example.org/dokumenty/usneseni-1.pdf',
      publishedAt: '2026-12-10T23:00:00.000Z',
    });
    expect(list.items[0]?.text).toBeUndefined();
    expect(list.redacted).toBe(1);
    expect(list.nextUrl).toBe('https://example.org/deska/?strana=2');
  });
});

describe('ostatní stránky', () => {
  it('vezme nadpis a text bez navigace a přepíše jména', () => {
    const html = `<html><head><title>Ukázka</title></head><body><nav>Menu</nav><main><h1>Odbor dopravy</h1><p>Vedoucí: Jindřich Pokusný</p><p>Úřední hodiny v pondělí od osmi do pěti. Telefon 311 000 111.</p></main><footer>Patička</footer></body></html>`;
    const page = extractPage(html, {
      url: 'https://example.org/mesto/odbory/doprava/',
      sourceName: 'Ukázka',
      fetchedAt: FETCHED,
    });
    expect(page?.item.kind).toBe('contact');
    expect(page?.item.title).toBe('Odbor dopravy');
    expect(page?.item.text).toContain('311 000 111');
    expect(page?.item.text).not.toContain('Menu');
    expect(page?.item.text).not.toContain('Pokusný');
    expect(page?.redacted).toBeGreaterThan(0);
  });
});

describe('kalendář muzea (iCal)', () => {
  it('čte události včetně místního času', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'UID:a1@example.org',
      'SUMMARY:Ukázková prohlídka',
      'DTSTART:20261220T140000',
      'DTEND:20261220T153000',
      'LOCATION:Ukázkové muzeum',
      'DESCRIPTION:Krátký popis\\, s čárkou',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'SUMMARY:Bez začátku',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const events = parseIcal(ics, {
      sourceName: 'Ukázkové muzeum',
      sourceUrl: 'https://example.org/kalendar.ics',
      fetchedAt: FETCHED,
    });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      title: 'Ukázková prohlídka',
      startsAt: '2026-12-20T13:00:00.000Z',
      endsAt: '2026-12-20T14:30:00.000Z',
      placeName: 'Ukázkové muzeum',
      text: 'Krátký popis, s čárkou',
    });
  });
});

describe('jízdní řády (GTFS)', () => {
  const zip = zipSync({
    'stops.txt': strToU8(
      'stop_id,stop_name,stop_lat,stop_lon,platform_code\nU1,Beroun,49.96,14.07,A\nU2,Praha hl.n.,50.08,14.43,\nU3,Králův Dvůr,49.95,14.03,\n',
    ),
    'routes.txt': strToU8(
      'route_id,route_short_name,route_long_name,route_type\nL1,S7,Praha - Beroun,2\nL2,99,Jinam,3\n',
    ),
    'trips.txt': strToU8(
      'route_id,service_id,trip_id,trip_headsign\nL1,S,T1,Praha\nL2,S,T2,Nikam\n',
    ),
    'stop_times.txt': strToU8(
      'trip_id,arrival_time,departure_time,stop_id,stop_sequence\nT1,08:00:00,08:01:00,U1,1\nT1,08:50:00,08:51:00,U2,2\nT2,09:00:00,09:00:00,U2,1\nT1,25:10:00,25:10:00,U3,3\n',
    ),
    'calendar.txt': strToU8(
      'service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\nS,1,1,1,1,1,0,0,20261201,20261231\n',
    ),
    'calendar_dates.txt': strToU8('service_id,date,exception_type\nS,20261224,2\n'),
  });
  it('nechá zastávky okolí, linky přes ně, odjezdy a kalendář', () => {
    const transport = readGtfs(zip, { stopPrefixes: ['Beroun', 'Králův Dvůr'] });
    expect(transport.stops.map((s) => s.name)).toEqual(['Beroun', 'Králův Dvůr']);
    expect(transport.routes.map((r) => r.shortName)).toEqual(['S7']);
    expect(transport.departures).toEqual([
      { stopId: 'U1', routeId: 'L1', headsign: 'Praha', time: '08:01:00', serviceId: 'S' },
      { stopId: 'U3', routeId: 'L1', headsign: 'Praha', time: '25:10:00', serviceId: 'S' },
    ]);
    expect(transport.services[0]).toMatchObject({
      days: [true, true, true, true, true, false, false],
      removed: ['20261224'],
    });
  });
});

describe('převod souřadnic S-JTSK', () => {
  it('sedí na příklad z návodu EPSG a vrací se zpět', () => {
    const lat = 50 + 12 / 60 + 32.442 / 3600;
    const lon = 16 + 50 / 60 + 59.179 / 3600;
    const f = krovakForward(lat, lon);
    expect(f.southing).toBeCloseTo(1_050_538.63, 1);
    expect(f.westing).toBeCloseTo(568_991.0, 1);
    const back = krovakInverse(f.southing, f.westing);
    expect(back.lat).toBeCloseTo(lat, 8);
    expect(back.lon).toBeCloseTo(lon, 8);
  });
  it('bod u Berouna zůstane u Berouna', () => {
    const b = krovakForward(49.9639, 14.0722);
    const wgs = sjtskToWgs84(-b.southing, -b.westing);
    expect(Math.abs(wgs.lat - 49.9639)).toBeLessThan(0.005);
    expect(Math.abs(wgs.lon - 14.0722)).toBeLessThan(0.005);
  });
});

describe('adresy z RÚIAN', () => {
  const b = krovakForward(49.9639, 14.0722);
  const header =
    'Kód ADM;Kód obce;Název obce;Kód části obce;Název části obce;Kód ulice;Název ulice;Typ SO;Číslo domovní;Číslo orientační;Znak čísla orientačního;PSČ;Souřadnice Y;Souřadnice X;Platí Od';
  const row = (municipality: string, y: number, x: number) =>
    `1001;1;${municipality};2;Ukázková část;3;Ukázková ulice;č.p.;123;4;a;26601;${-y};${-x};2020-01-01`;
  it('vybere obec, převede souřadnice a složí popisek', () => {
    const csv = [
      header,
      row('Beroun', b.westing, b.southing),
      row('Jiná obec', b.westing, b.southing),
    ].join('\n');
    const addresses = parseRuianCsv(csv, { municipality: 'Beroun' });
    expect(addresses).toHaveLength(1);
    expect(addresses[0]).toMatchObject({
      id: '1001',
      street: 'Ukázková ulice',
      number: '123/4a',
      postalCode: '26601',
      label: 'Ukázková ulice 123/4a, Beroun',
    });
    expect(Math.abs((addresses[0]?.lat ?? 0) - 49.9639)).toBeLessThan(0.005);
  });
  it('špatné souřadnice zastaví import', () => {
    const csv = [header, row('Beroun', 100_000, 100_000)].join('\n');
    expect(() => parseRuianCsv(csv, { municipality: 'Beroun' })).toThrow(/mimo okolí/);
  });
  it('chybějící sloupec řekne česky', () => {
    expect(() => parseRuianCsv('a;b\n1;2', { municipality: 'Beroun' })).toThrow(/chybí sloupec/);
  });
  it('zip s CSV se rozbalí', () => {
    const zip = zipSync({ 'adresy.csv': strToU8(header) });
    expect(csvFromBytes(zip)).toBe(header);
  });
});

describe('OpenStreetMap', () => {
  it('vezme body i středy cest, jména jen místa, u každého zdroj a licenci', () => {
    const benches = {
      elements: [
        { type: 'node', id: 1, lat: 49.96, lon: 14.07, tags: { amenity: 'bench' } },
        { type: 'node', id: 3, tags: { amenity: 'bench' } },
      ],
    };
    const playgrounds = {
      elements: [
        {
          type: 'way',
          id: 2,
          center: { lat: 49.97, lon: 14.08 },
          tags: { leisure: 'playground', name: 'Ukázkové hřiště', operator: 'Nějaký Člověk' },
        },
        { type: 'node', id: 4, lat: 49.98, lon: 14.09, tags: { leisure: 'playground' } },
      ],
    };
    const bench = OSM_GROUPS.find((g) => g.id === 'bench');
    const playground = OSM_GROUPS.find((g) => g.id === 'playground');
    const places = [
      ...osmToPlaces(benches, bench!, FETCHED),
      ...osmToPlaces(playgrounds, playground!, FETCHED),
    ];
    expect(places.map((p) => [p.name, p.kind])).toEqual([
      ['Lavička', 'bench'],
      ['Ukázkové hřiště', 'playground'],
      ['Dětské hřiště', 'playground'],
    ]);
    expect(places[0]?.source).toMatchObject({
      url: 'https://www.openstreetmap.org/node/1',
      license: expect.stringContaining('ODbL'),
    });
    expect(JSON.stringify(places)).not.toContain('Nějaký Člověk');
  });
});

describe('Hlídač státu', () => {
  it('každá položka má odkaz; bez odkazu a s fyzickou osobou se vynechá', () => {
    const payload = {
      results: [
        {
          odkaz: 'https://www.hlidacstatu.cz/Detail/1',
          predmet: 'Oprava ukázkové lávky',
          hodnotaBezDph: 1_234_567,
          datumUzavreni: '2026-11-01T00:00:00',
          smluvniStrany: [
            { ico: '00233129', nazev: 'Město' },
            { ico: '12345678', nazev: 'Ukázková stavební s. r. o.' },
          ],
        },
        { predmet: 'Bez odkazu', smluvniStrany: [{ ico: '12345678' }] },
        {
          odkaz: 'https://www.hlidacstatu.cz/Detail/3',
          predmet: 'Smlouva s osobou',
          smluvniStrany: [{ ico: '', nazev: 'Božena Vzorková' }],
        },
      ],
    };
    const { items, dropped } = contractsToItems(payload, FETCHED);
    expect(dropped).toBe(2);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      kind: 'openData',
      url: 'https://www.hlidacstatu.cz/Detail/1',
      source: {
        name: 'Hlídač státu',
        url: 'https://www.hlidacstatu.cz/Detail/1',
        license: expect.stringContaining('CC BY 4.0'),
      },
    });
    expect(items[0]?.summary).toContain('Zdroj: Hlídač státu');
  });
});

describe('Golemio', () => {
  it('čte odpověď opatrně', () => {
    const rows = parseDepartureBoards({
      departures: [
        {
          route: { short_name: 'S7' },
          trip: { headsign: 'Praha' },
          stop: { name: 'Beroun' },
          departure_timestamp: {
            scheduled: '2026-12-16T10:00:00+01:00',
            predicted: '2026-12-16T10:02:00+01:00',
          },
          delay: { is_available: true, seconds: 120 },
        },
        { nic: 1 },
      ],
    });
    expect(rows).toEqual([
      {
        stop: 'Beroun',
        line: 'S7',
        headsign: 'Praha',
        scheduled: '2026-12-16T10:00:00+01:00',
        predicted: '2026-12-16T10:02:00+01:00',
        delaySeconds: 120,
      },
    ]);
    expect(parseDepartureBoards(null)).toEqual([]);
  });
});

describe('soubory v data/', () => {
  let dir = '';
  afterEach(async () => {
    if (dir) await rm(dir, { recursive: true, force: true });
  });
  it('nesou značku převzatého obsahu a čtou se zpět', async () => {
    dir = await mkdtemp(join(tmpdir(), 'import-test-'));
    const file = join(dir, 'x.json');
    await writeStore(file, 'x', 'imported', [{ a: 1 }], FETCHED);
    expect(await readFile(file, 'utf8')).toContain(SENTINEL);
    expect((await readStore<{ a: number }>(file))?.items).toEqual([{ a: 1 }]);
    await writeFile(file, '{"items":[]}');
    await expect(readStore(file)).rejects.toThrow(/nemá tvar/);
  });
});

describe('kontrola, že převzatý obsah není v gitu', () => {
  it('zachytí soubor v data/, chybějící .gitignore a značku v souboru', () => {
    const files: Record<string, string> = {
      'apps/web/x.json': `{"_importedContent":"${SENTINEL}"}`,
      'README.md': 'ahoj',
    };
    const problems = findProblems(
      ['data/import/news.json', 'apps/web/x.json', 'README.md'],
      (f) => files[f] ?? '',
      'node_modules/\n',
    );
    expect(problems).toHaveLength(3);
    expect(findProblems(['README.md'], () => 'ahoj', 'data/\n')).toEqual([]);
  });
});

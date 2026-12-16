/**
 * pnpm import:guide-photos: for every place of the guide with a Commons category,
 * reads up to three free-licence photos (author, licence, link) and the coordinates
 * from the Commons API, and writes them into
 * `apps/web/src/features/guide/content/places.json`.
 *
 * Only thumbnails are referenced (500 px wide, on upload.wikimedia.org); no image is
 * downloaded or stored. The Commons API is called one request at a time with a pause,
 * and waits when it answers 429.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { repoRoot } from '@beroun/server/tooling';
import {
  inDistrictBox,
  medianPoint,
  photoFromPage,
  type CommonsPage,
  type GuidePhoto,
} from './commons.js';

const API = 'https://commons.wikimedia.org/w/api.php';
const USER_AGENT = 'BerounDemoGuide/0.1 (open demo of a district guide; one-off import tool)';
const PAUSE_MS = 2500;
const PHOTOS_PER_PLACE = 3;
export const PLACES_FILE = resolve(repoRoot, 'apps/web/src/features/guide/content/places.json');

interface Place {
  id: string;
  location: { lat: number; lon: number };
  locationSource: string;
  commons: { category: string; wikidata: string | null } | null;
  photos: GuidePhoto[];
  [key: string]: unknown;
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function query(
  params: Record<string, string>,
): Promise<{ query?: { pages?: CommonsPage[] } }> {
  const url = new URL(API);
  const all = { action: 'query', format: 'json', formatversion: '2', ...params };
  for (const [key, value] of Object.entries(all)) url.searchParams.set(key, value);
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (res.status === 429 || res.status >= 500) {
      const wait = Number(res.headers.get('retry-after')) || 15 * (attempt + 1);
      console.log(`  Commons says ${res.status}, waiting ${wait} s`);
      await sleep(wait * 1000);
      continue;
    }
    if (!res.ok) throw new Error(`Commons ${res.status}`);
    const text = await res.text();
    try {
      return JSON.parse(text) as { query?: { pages?: CommonsPage[] } };
    } catch {
      console.log('  Commons sent no JSON, waiting 20 s');
      await sleep(20_000);
    }
  }
  throw new Error('Commons did not answer');
}

export async function run(only: string[] = []): Promise<void> {
  const places = JSON.parse(readFileSync(PLACES_FILE, 'utf8')) as Place[];
  const withCategory = places.filter(
    (p) => p.commons && (only.length === 0 || only.includes(p.id)),
  );

  // Coordinates of the categories, 40 titles per request.
  const categoryCoords = new Map<string, { lat: number; lon: number }>();
  for (let i = 0; i < withCategory.length; i += 40) {
    const chunk = withCategory.slice(i, i + 40);
    const titles = chunk.map((p) => `Category:${p.commons?.category}`).join('|');
    const result = await query({ titles, prop: 'coordinates', coprimary: 'all', colimit: '500' });
    for (const page of result.query?.pages ?? []) {
      const c = page.coordinates?.[0];
      if (page.title && c) categoryCoords.set(page.title, { lat: c.lat, lon: c.lon });
    }
    await sleep(PAUSE_MS);
  }

  for (const place of withCategory) {
    const category = place.commons?.category ?? '';
    console.log(`${place.id}: ${category}`);
    const result = await query({
      generator: 'categorymembers',
      gcmtitle: `Category:${category}`,
      gcmtype: 'file',
      gcmlimit: '40',
      prop: 'imageinfo|coordinates',
      iiprop: 'url|extmetadata|mime|size',
      iiurlwidth: '640',
      iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|ObjectName',
      coprimary: 'all',
      colimit: '500',
    });
    const pages = result.query?.pages ?? [];
    const photos: GuidePhoto[] = [];
    for (const page of pages) {
      const photo = photoFromPage(page);
      if (!photo) continue;
      const info = page.imageinfo?.[0];
      // Prefer landscape photos; they fit the cards.
      if (info?.width && info.height && info.width < info.height * 1.1) continue;
      photos.push(photo);
      if (photos.length >= PHOTOS_PER_PLACE) break;
    }
    place.photos = photos;

    const own = categoryCoords.get(`Category:${category}`);
    const filePoints = pages.flatMap((p) => p.coordinates ?? []);
    const point = own ?? medianPoint(filePoints);
    if (point && inDistrictBox(point)) {
      place.location = {
        lat: Math.round(point.lat * 1e5) / 1e5,
        lon: Math.round(point.lon * 1e5) / 1e5,
      };
      place.locationSource = own ? 'commons-category' : 'commons-files';
    }
    console.log(`  ${photos.length} photos, location ${place.locationSource}`);
    writeFileSync(PLACES_FILE, JSON.stringify(places, null, 2) + '\n');
    await sleep(PAUSE_MS);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  run(process.argv.slice(2)).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

/**
 * pnpm check:guide: fails when the data of the district guide breaks a rule.
 *
 * - every photo has an author, a free licence, a link to its Commons page and
 *   a thumbnail on upload.wikimedia.org,
 * - every place has at least one source with an https link, texts in Czech and English,
 *   a municipality of the district (Křivoklát and Zbiroh are not), and a location in the district,
 * - every group of visitors has at least a half-day and a full-day trip, and trips only
 *   use known places.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { repoRoot } from '@beroun/server/tooling';
import { inDistrictBox, isFreeLicense } from './commons.js';

export const GROUPS = [
  'families',
  'walkers',
  'cyclists',
  'paddlers',
  'seniors',
  'history',
  'train',
] as const;

/** The 85 municipalities of the Beroun district (en.wikipedia Beroun_District, see docs/pruzkum). */
export const DISTRICT_MUNICIPALITIES = [
  'Bavoryně',
  'Beroun',
  'Běštín',
  'Březová',
  'Broumy',
  'Bubovice',
  'Bykoš',
  'Bzová',
  'Cerhovice',
  'Chaloupky',
  'Chlustina',
  'Chodouň',
  'Chrustenice',
  'Chyňava',
  'Drozdov',
  'Felbabka',
  'Hlásná Třebaň',
  'Hořovice',
  'Hostomice',
  'Hředle',
  'Hudlice',
  'Hvozdec',
  'Hýskov',
  'Jivina',
  'Karlštejn',
  'Komárov',
  'Koněprusy',
  'Korno',
  'Kotopeky',
  'Králův Dvůr',
  'Kublov',
  'Lážovice',
  'Lhotka',
  'Libomyšl',
  'Liteň',
  'Loděnice',
  'Lochovice',
  'Lužce',
  'Malá Víska',
  'Málkov',
  'Měňany',
  'Mezouň',
  'Mořina',
  'Mořinka',
  'Nenačovice',
  'Nesvačily',
  'Neumětely',
  'Nižbor',
  'Nový Jáchymov',
  'Olešná',
  'Osek',
  'Osov',
  'Otmíče',
  'Otročiněves',
  'Podbrdy',
  'Podluhy',
  'Praskolesy',
  'Rpety',
  'Skřipel',
  'Skuhrov',
  'Srbsko',
  'Stašov',
  'Suchomasty',
  'Svatá',
  'Svatý Jan pod Skalou',
  'Svinaře',
  'Tetín',
  'Tlustice',
  'Tmaň',
  'Točník',
  'Trubín',
  'Trubská',
  'Újezd',
  'Velký Chlumec',
  'Vinařice',
  'Vižina',
  'Vráž',
  'Všeradice',
  'Vysoký Újezd',
  'Zadní Třebaň',
  'Zaječov',
  'Záluží',
  'Zdice',
  'Žebrák',
  'Železná',
] as const;

interface PhotoData {
  file?: string;
  thumbUrl?: string;
  author?: string;
  license?: string;
  sourceUrl?: string;
}
interface PlaceData {
  id?: string;
  name?: { cs?: string; en?: string };
  municipality?: string;
  groups?: string[];
  location?: { lat: number; lon: number };
  locationSource?: string;
  text?: { cs?: string; en?: string };
  access?: { cs?: string; en?: string };
  sources?: { name?: string; url?: string }[];
  photos?: PhotoData[];
}
interface TripData {
  id?: string;
  group?: string;
  length?: string;
  stops?: string[];
  title?: { cs?: string; en?: string };
}

const isHttps = (url: string | undefined) => !!url && /^https:\/\/[^\s/]+\.[^\s]+$/.test(url);

export function checkGuide(
  places: readonly PlaceData[],
  trips: readonly TripData[],
  expectedPlaces = 45,
): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  if (places.length !== expectedPlaces) {
    problems.push(`Míst má být ${expectedPlaces}, je ${places.length}.`);
  }
  for (const place of places) {
    const id = place.id ?? '(bez id)';
    if (!place.id) problems.push('Místo bez id.');
    else if (ids.has(place.id)) problems.push(`${id}: id se opakuje.`);
    ids.add(id);
    if (!place.name?.cs || !place.name.en) problems.push(`${id}: chybí název česky nebo anglicky.`);
    if (!place.text?.cs || !place.text.en) problems.push(`${id}: chybí text česky nebo anglicky.`);
    if (!place.access?.cs || !place.access.en) {
      problems.push(`${id}: chybí „jak se tam dostat“ česky nebo anglicky.`);
    }
    if (
      !place.municipality ||
      !(DISTRICT_MUNICIPALITIES as readonly string[]).includes(place.municipality)
    ) {
      problems.push(`${id}: obec „${place.municipality ?? ''}“ není v okrese Beroun.`);
    }
    if (!place.location || !inDistrictBox(place.location)) {
      problems.push(`${id}: poloha chybí nebo je mimo okres.`);
    }
    if (!place.locationSource) problems.push(`${id}: chybí původ polohy (locationSource).`);
    for (const group of place.groups ?? []) {
      if (!(GROUPS as readonly string[]).includes(group))
        problems.push(`${id}: neznámá skupina ${group}.`);
    }
    if (!place.groups?.length) problems.push(`${id}: místo nepatří do žádné skupiny.`);
    const sources = place.sources ?? [];
    if (!sources.length) problems.push(`${id}: chybí zdroj.`);
    for (const source of sources) {
      if (!source.name || !isHttps(source.url))
        problems.push(`${id}: zdroj bez jména nebo odkazu https.`);
    }
    for (const photo of place.photos ?? []) {
      const where = `${id}: fotka ${photo.file ?? '(bez názvu)'}`;
      if (!photo.author?.trim()) problems.push(`${where} nemá autora.`);
      if (!photo.license?.trim()) problems.push(`${where} nemá licenci.`);
      else if (!isFreeLicense(photo.license))
        problems.push(`${where} má neprověřenou licenci „${photo.license}“.`);
      if (!photo.sourceUrl?.startsWith('https://commons.wikimedia.org/wiki/File:')) {
        problems.push(`${where} nemá odkaz na stránku souboru na Commons.`);
      }
      if (!photo.thumbUrl?.startsWith('https://upload.wikimedia.org/')) {
        problems.push(`${where} nemá náhled na upload.wikimedia.org.`);
      }
    }
  }
  const tripIds = new Set<string>();
  for (const trip of trips) {
    const id = trip.id ?? '(bez id)';
    if (tripIds.has(id)) problems.push(`výlet ${id}: id se opakuje.`);
    tripIds.add(id);
    if (!trip.title?.cs || !trip.title.en) problems.push(`výlet ${id}: chybí název.`);
    if (!trip.stops?.length) problems.push(`výlet ${id}: žádné zastávky.`);
    for (const stop of trip.stops ?? []) {
      if (!ids.has(stop)) problems.push(`výlet ${id}: neznámé místo ${stop}.`);
    }
  }
  for (const group of GROUPS) {
    const own = trips.filter((t) => t.group === group);
    if (!own.some((t) => t.length === 'half'))
      problems.push(`skupina ${group}: chybí půldenní výlet.`);
    if (!own.some((t) => t.length === 'full'))
      problems.push(`skupina ${group}: chybí celodenní výlet.`);
  }
  return problems;
}

export function readGuideData(root = repoRoot) {
  const dir = resolve(root, 'apps/web/src/features/guide/content');
  return {
    places: JSON.parse(readFileSync(resolve(dir, 'places.json'), 'utf8')) as PlaceData[],
    trips: JSON.parse(readFileSync(resolve(dir, 'trips.json'), 'utf8')) as TripData[],
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { places, trips } = readGuideData();
  const problems = checkGuide(places, trips);
  if (problems.length) {
    console.error(`Data průvodce porušují pravidla:\n${problems.map((p) => `- ${p}`).join('\n')}`);
    process.exitCode = 1;
  } else {
    const photos = places.reduce((n, p) => n + (p.photos?.length ?? 0), 0);
    console.log(
      `Data průvodce jsou v pořádku: ${places.length} míst, ${photos} fotek, ${trips.length} výletů.`,
    );
  }
}

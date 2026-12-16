/**
 * Places from OpenStreetMap through the Overpass API: points of interest, playgrounds,
 * benches, parking, chargers, routes. Licence ODbL, credit "© přispěvatelé OpenStreetMap".
 *
 * The public Overpass server is meant for light, one-off use (docs/pruzkum/verejna-data.md, 7):
 * a few queries, one at a time, with a pause. A different server can be set in OVERPASS_URL.
 */
import type { PlaceItem } from '../types.js';

/** OSM relation of the Beroun district (research, round 1): area id = 3600000000 + relation. */
export const DISTRICT_AREA = 3_600_442_335;
export const OSM_LICENSE = 'ODbL 1.0, © přispěvatelé OpenStreetMap';
export const DEFAULT_OVERPASS = 'https://overpass-api.de/api/interpreter';

export interface OsmGroup {
  id: string;
  /** Overpass selectors, each on one line. */
  selectors: string[];
  kind: (tags: Record<string, string>) => string | null;
  limit: number;
}

export const OSM_GROUPS: OsmGroup[] = [
  {
    id: 'poi',
    selectors: [
      'nwr["tourism"~"^(viewpoint|attraction|museum|information)$"]',
      'nwr["historic"~"^(castle|ruins|monument|memorial)$"]',
      'nwr["amenity"="drinking_water"]',
    ],
    kind: (t) =>
      t.tourism === 'viewpoint'
        ? 'viewpoint'
        : t.tourism === 'museum'
          ? 'museum'
          : t.historic === 'castle' || t.historic === 'ruins'
            ? 'castle'
            : t.amenity === 'drinking_water'
              ? 'water'
              : t.historic
                ? 'monument'
                : 'attraction',
    limit: 600,
  },
  {
    id: 'playground',
    selectors: ['nwr["leisure"="playground"]'],
    kind: () => 'playground',
    limit: 400,
  },
  { id: 'bench', selectors: ['node["amenity"="bench"]'], kind: () => 'bench', limit: 1500 },
  {
    id: 'parking',
    selectors: ['nwr["amenity"="parking"]["access"!="private"]'],
    kind: () => 'parking',
    limit: 600,
  },
  {
    id: 'charging',
    selectors: ['nwr["amenity"="charging_station"]'],
    kind: () => 'charging',
    limit: 200,
  },
  {
    id: 'routes',
    selectors: ['rel["route"~"^(hiking|bicycle|foot)$"]["name"]'],
    kind: (t) => (t.route === 'bicycle' ? 'cycleRoute' : 'trail'),
    limit: 300,
  },
];

export function overpassQuery(group: OsmGroup, area = DISTRICT_AREA): string {
  const body = group.selectors.map((s) => `${s}(area.a);`).join('');
  return `[out:json][timeout:90];area(${area})->.a;(${body});out center tags ${group.limit};`;
}

interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const KIND_NAMES: Record<string, string> = {
  bench: 'Lavička',
  playground: 'Dětské hřiště',
  parking: 'Parkoviště',
  charging: 'Nabíječka',
  water: 'Pítko',
};

/** Overpass answer to places. Names are the place's name, never an operator or contact. */
export function osmToPlaces(answer: unknown, group: OsmGroup, fetchedAt: string): PlaceItem[] {
  const elements = ((answer as { elements?: OsmElement[] } | null)?.elements ?? []) as OsmElement[];
  const out: PlaceItem[] = [];
  for (const el of elements) {
    const tags = el.tags ?? {};
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    const kind = group.kind(tags);
    if (lat === undefined || lon === undefined || !kind) continue;
    const name = (tags.name ?? '').trim() || KIND_NAMES[kind] || '';
    if (!name) continue;
    const url = `https://www.openstreetmap.org/${el.type}/${el.id}`;
    const details = [
      tags.description,
      tags.ref ? `Označení ${tags.ref}` : '',
      tags.capacity ? `Kapacita ${tags.capacity}` : '',
    ]
      .filter(Boolean)
      .join('. ');
    out.push({
      name: name.slice(0, 200),
      kind,
      lat,
      lon,
      ...(details ? { text: details.slice(0, 1000) } : {}),
      ...(tags.website?.startsWith('http') ? { url: tags.website } : {}),
      source: { name: 'OpenStreetMap', url, fetchedAt, license: OSM_LICENSE },
    });
  }
  return out;
}

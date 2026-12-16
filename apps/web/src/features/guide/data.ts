import placesJson from './content/places.json';
import tripsJson from './content/trips.json';
import type { GroupId, GuidePlace, GuideTrip, Lang, Text2 } from './types';

export const PLACES = placesJson as unknown as GuidePlace[];
export const TRIPS = tripsJson as unknown as GuideTrip[];

const BY_ID = new Map(PLACES.map((p) => [p.id, p]));
export const placeById = (id: string | undefined) => (id ? BY_ID.get(id) : undefined);
export const tripById = (id: string | undefined) => TRIPS.find((t) => t.id === id);

/** German is prepared: until texts exist it falls back to English. */
export function pick(text: Text2, lang: Lang): string {
  return lang === 'cs' ? text.cs : text.en;
}

// ------------------------------------------------------------------ layers

export const LAYERS = ['heritage', 'nature', 'culture', 'transport'] as const;
export type LayerId = (typeof LAYERS)[number];

const LAYER_OF_KIND: Record<string, LayerId> = {
  castle: 'heritage',
  chateau: 'heritage',
  monastery: 'heritage',
  town: 'heritage',
  nature: 'nature',
  cave: 'nature',
  trail: 'nature',
  viewpoint: 'nature',
  river: 'nature',
  museum: 'culture',
  cinema: 'culture',
  craft: 'culture',
  activity: 'culture',
  station: 'transport',
  cycling: 'transport',
};

export const layerOf = (place: GuidePlace): LayerId => LAYER_OF_KIND[place.kind] ?? 'nature';

/** Theme variable of the pin of each layer. */
export const LAYER_TONE: Record<LayerId, string> = {
  heritage: '--color-accent',
  nature: '--color-success',
  culture: '--color-warn',
  transport: '--color-ink-muted',
};

// ------------------------------------------------------------------ geography

const R = 6371;
const rad = (deg: number) => (deg * Math.PI) / 180;

export function distanceKm(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Length of a trip: straight lines between the stops plus a quarter for bends. An estimate. */
export function tripKm(trip: GuideTrip): number {
  const points = trip.stops.map((id) => placeById(id)).filter((p): p is GuidePlace => !!p);
  let sum = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    if (a && b) sum += distanceKm(a.location, b.location);
  }
  return Math.max(0.5, Math.round(sum * 1.25 * 2) / 2);
}

/** Places within `km` of a place, nearest first, without the place itself. */
export function nearby(place: GuidePlace, km = 6, limit = 4): GuidePlace[] {
  return PLACES.filter((p) => p.id !== place.id)
    .map((p) => ({ p, d: distanceKm(place.location, p.location) }))
    .filter((x) => x.d <= km)
    .sort((a, b) => a.d - b.d)
    .slice(0, limit)
    .map((x) => x.p);
}

/** Microdegrees, the unit of the shared map component. */
export const micro = (p: { lat: number; lon: number }) => ({
  lat: Math.round(p.lat * 1e6),
  lon: Math.round(p.lon * 1e6),
});

export function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// ------------------------------------------------------------------ groups

export interface GroupInfo {
  id: GroupId;
  icon: string;
  name: Text2;
  intro: Text2;
  /** A tip for the top of the page. */
  tip: Text2;
  /** Layers shown first on the map. */
  layers: LayerId[];
}

export const GROUPS: GroupInfo[] = [
  {
    id: 'families',
    icon: '👨‍👩‍👧',
    name: { cs: 'Rodiny s dětmi', en: 'Families with children' },
    intro: {
      cs: 'Jeskyně, zkameněliny, hrady a bazén. Místa, kde děti nezaspí.',
      en: 'Caves, fossils, castles and a pool. Places where children stay awake.',
    },
    tip: {
      cs: 'Na jeskyni si vezmi mikinu a na kopec pevné boty.',
      en: 'Bring a jumper for the cave and sturdy shoes for the hill.',
    },
    layers: ['nature', 'culture', 'heritage'],
  },
  {
    id: 'walkers',
    icon: '🥾',
    name: { cs: 'Pěší', en: 'Walkers' },
    intro: {
      cs: 'Značené stezky, vyhlídky a zříceniny. Od vlaku rovnou do přírody.',
      en: 'Marked trails, viewpoints and ruins. From the train straight into nature.',
    },
    tip: {
      cs: 'Od nádraží Srbsko vede několik okruhů, vyber si podle času.',
      en: 'Several circuits start at Srbsko station; choose by time.',
    },
    layers: ['nature', 'heritage'],
  },
  {
    id: 'cyclists',
    icon: '🚴',
    name: { cs: 'Cyklisté', en: 'Cyclists' },
    intro: {
      cs: 'Cesta podél Berounky a vlak, který kolo vezme. Ověřené trasy zatím chybí, ber tohle jako inspiraci.',
      en: 'A ride along the Berounka and a train that takes your bike. Verified routes are still missing, take this as inspiration.',
    },
    tip: {
      cs: 'Před výletem si u dopravce ověř, jak se kola převážejí.',
      en: 'Check with the operator how bikes are carried before you go.',
    },
    layers: ['transport', 'nature'],
  },
  {
    id: 'paddlers',
    icon: '🛶',
    name: { cs: 'Vodáci', en: 'Paddlers' },
    intro: {
      cs: 'Berounka od Berouna ke Svatojánským proudům. Půjčovny a přístaviště zatím v průvodci nejsou.',
      en: 'The Berounka from Beroun to the Svatý Jan rapids. Rentals and landing stages are not in the guide yet.',
    },
    tip: {
      cs: 'Stav vody a pravidla sjezdu si vždy ověř těsně před vyplutím.',
      en: 'Always check the water level and rules right before you set off.',
    },
    layers: ['nature', 'transport'],
  },
  {
    id: 'seniors',
    icon: '🧓',
    name: { cs: 'Senioři', en: 'Seniors' },
    intro: {
      cs: 'Klidné tempo: muzea, zámky a náměstí, kam se dojde bez velkých kopců.',
      en: 'A calm pace: museums, chateaux and squares reachable without big hills.',
    },
    tip: {
      cs: 'Delší prohlídky si rozděl, v centrech je dost míst k sezení.',
      en: 'Split longer visits; there are plenty of places to sit in the centres.',
    },
    layers: ['culture', 'heritage'],
  },
  {
    id: 'history',
    icon: '🏰',
    name: { cs: 'Historie', en: 'History' },
    intro: {
      cs: 'Hrady, zámky, kláštery a městské brány. Dva největší jsou Karlštejn a Točník.',
      en: 'Castles, chateaux, monasteries and town gates. The two biggest are Karlštejn and Točník.',
    },
    tip: {
      cs: 'Sezónní památky si předem ověř na jejich webu.',
      en: 'Check seasonal sights on their websites beforehand.',
    },
    layers: ['heritage', 'culture'],
  },
  {
    id: 'train',
    icon: '🚆',
    name: { cs: 'Vlakem z Prahy', en: 'By train from Prague' },
    intro: {
      cs: 'Linka S7 vás z Prahy doveze ke Karlštejnu, do Srbska i do Berouna. Auto nepotřebuješ.',
      en: 'Line S7 takes you from Prague to Karlštejn, Srbsko and Beroun. No car needed.',
    },
    tip: {
      cs: 'Jízdenku koupíš v systému PID, spoj si vyhledej před odjezdem.',
      en: 'Tickets are sold in the PID system; look up your connection before leaving.',
    },
    layers: ['transport', 'heritage'],
  },
];

export const groupById = (id: GroupId) => GROUPS.find((g) => g.id === id) ?? GROUPS[0]!;

export const placesOfGroup = (group: GroupId) => PLACES.filter((p) => p.groups.includes(group));
export const tripsOfGroup = (group: GroupId) => TRIPS.filter((t) => t.group === group);

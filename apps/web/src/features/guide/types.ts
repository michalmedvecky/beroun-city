/** Languages of the guide. German is prepared (switch shown), texts fall back to English. */
export const LANGS = ['cs', 'en', 'de'] as const;
export type Lang = (typeof LANGS)[number];

/** Texts the guide has in Czech and English. */
export interface Text2 {
  cs: string;
  en: string;
}

export const GROUP_IDS = [
  'families',
  'walkers',
  'cyclists',
  'paddlers',
  'seniors',
  'history',
  'train',
] as const;
export type GroupId = (typeof GROUP_IDS)[number];

export interface GuidePhoto {
  file: string;
  thumbUrl: string;
  width: number;
  height: number;
  author: string;
  license: string;
  licenseUrl: string | null;
  sourceUrl: string;
  caption: string;
}

export interface GuidePlace {
  id: string;
  number: number;
  name: Text2;
  municipality: string;
  kind: string;
  groups: GroupId[];
  /** Degrees (WGS 84). */
  location: { lat: number; lon: number };
  /** Where the coordinates come from: `commons-category`, `commons-files` or `estimate`. */
  locationSource: string;
  /** Name of the nearest stop in the PID timetable, for connections. */
  station: string | null;
  officialUrl: string | null;
  text: Text2;
  access: Text2;
  commons: { category: string; wikidata: string | null } | null;
  sources: { name: string; url: string }[];
  photos: GuidePhoto[];
}

export type TripLength = 'half' | 'full';
export type Difficulty = 'easy' | 'medium' | 'hard';

export interface GuideTrip {
  id: string;
  group: GroupId;
  length: TripLength;
  /** Estimated hours including stops. */
  hours: number;
  difficulty: Difficulty;
  mode: 'walk' | 'bike' | 'train' | 'bus' | 'paddle';
  title: Text2;
  summary: Text2;
  transport: Text2;
  stops: string[];
}

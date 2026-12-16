/**
 * Shared pieces of record bodies. In lexicons they live in `city.beroun.defs`.
 */
import { s, type Infer } from './schema.js';

/** A photo or short video stored under its hash (POST /api/files). */
export const media = s.ref(
  'media',
  s.object({
    hash: s.string({ format: 'hash', description: 'SHA-256 otisk souboru' }),
    mimeType: s.string({ maxLength: 100 }),
    size: s.integer({ minimum: 1 }),
    alt: s.optional(s.string({ maxGraphemes: 500, description: 'popis pro čtečky' })),
  }),
);
export type Media = Infer<typeof media>;

/**
 * A point on the map in microdegrees (degrees × 1 000 000), WGS 84.
 * Lexicons have no floats, so coordinates are integers.
 */
export const point = s.ref(
  'point',
  s.object({
    lat: s.integer({ minimum: -90_000_000, maximum: 90_000_000 }),
    lon: s.integer({ minimum: -180_000_000, maximum: 180_000_000 }),
  }),
);
export type Point = Infer<typeof point>;

export const timeRange = s.ref(
  'timeRange',
  s.object({
    from: s.string({ format: 'datetime' }),
    to: s.string({ format: 'datetime' }),
  }),
);
export type TimeRange = Infer<typeof timeRange>;

/** Where imported content or open data comes from. Required for every taken item. */
export const source = s.ref(
  'source',
  s.object({
    name: s.string({ minLength: 1, maxLength: 300 }),
    url: s.string({ format: 'uri', maxLength: 2000 }),
    fetchedAt: s.optional(s.string({ format: 'datetime' })),
    license: s.optional(s.string({ maxLength: 300 })),
  }),
);
export type Source = Infer<typeof source>;

/** Signed code (see codes.ts) carried inside a record as a proof, e.g. a badge code. */
export const signedCode = s.string({ minLength: 10, maxLength: 4000 });

export const text = (maxGraphemes: number, minLength = 0) =>
  s.string({ maxGraphemes, maxLength: maxGraphemes * 4, ...(minLength ? { minLength } : {}) });

export const hashRef = (description?: string) =>
  s.string({ format: 'hash', ...(description ? { description } : {}) });

export const did = (description?: string) =>
  s.string({ format: 'did', ...(description ? { description } : {}) });

export const datetime = (description?: string) =>
  s.string({ format: 'datetime', ...(description ? { description } : {}) });

// ---------------------------------------------------------------- geo helpers

/** Degrees to a `point`. */
export function toPoint(latDegrees: number, lonDegrees: number): Point {
  return { lat: Math.round(latDegrees * 1e6), lon: Math.round(lonDegrees * 1e6) };
}

export function fromPoint(p: Point): { lat: number; lon: number } {
  return { lat: p.lat / 1e6, lon: p.lon / 1e6 };
}

/** About 300 m north–south. */
export const COARSE_LAT_STEP = 2_700;
/** About 300 m east–west around Beroun (50° N). */
export const COARSE_LON_STEP = 4_200;

/**
 * Snaps a point to the centre of a square of about 300 × 300 m. Public offers
 * carry only this coarse point (docs/05-soukromi.md, Poloha).
 */
export function toCoarseArea(p: Point): Point {
  const snap = (value: number, step: number) => Math.floor(value / step) * step + step / 2;
  return { lat: snap(p.lat, COARSE_LAT_STEP), lon: snap(p.lon, COARSE_LON_STEP) };
}

export function isCoarseArea(p: Point): boolean {
  const coarse = toCoarseArea(p);
  return coarse.lat === p.lat && coarse.lon === p.lon;
}

/** Great-circle distance in metres. The reader's phone computes it, not the server. */
export function distanceMeters(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const lat1 = (a.lat / 1e6) * rad;
  const lat2 = (b.lat / 1e6) * rad;
  const dLat = lat2 - lat1;
  const dLon = ((b.lon - a.lon) / 1e6) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

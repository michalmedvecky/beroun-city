import { toCoarseArea, toPoint, type Point } from '@beroun/records';
import type { InstanceId } from './people.js';
import type { Rng } from './rng.js';

/** Approximate centres: Husovo náměstí in Beroun, the middle of Králův Dvůr. */
const CENTERS: Record<InstanceId, [number, number]> = {
  beroun: [49.9639, 14.0722],
  'kralovy-dvur': [49.952, 14.027],
};

/** A made-up point near the centre of an instance. The places are invented, not real addresses. */
export function nearCentre(rng: Rng, instance: InstanceId, radiusMeters = 900): Point {
  const [lat, lon] = CENTERS[instance];
  const r = radiusMeters * Math.sqrt(rng.next());
  const angle = rng.next() * 2 * Math.PI;
  const dLat = (r * Math.cos(angle)) / 111_320;
  const dLon = (r * Math.sin(angle)) / (111_320 * Math.cos((lat * Math.PI) / 180));
  return toPoint(lat + dLat, lon + dLon);
}

export const coarse = toCoarseArea;

/* eslint-disable @typescript-eslint/no-explicit-any -- parsed external data of unknown shape */
/**
 * Live departures and delays from the Golemio API of the Prague integrated transport.
 * Needs a free key in GOLEMIO_API_KEY. Without it, this source is skipped.
 *
 * NOT VERIFIED: the research only confirms the address shape `https://api.golemio.cz/{version}/{route}`,
 * the key sent as a token, and that "PID Departure Boards" exist with the parameter `aswIds`
 * (docs/pruzkum/verejna-data.md, 6.3). The path and the shape of the answer below are the
 * documented-looking ones and are read defensively; a person must check them on the first run.
 */
import type { PoliteHttp } from '../http.js';

export interface LiveDeparture {
  stop: string;
  line: string;
  headsign: string;
  scheduled: string | null;
  predicted: string | null;
  delaySeconds: number | null;
}

export const GOLEMIO_BASE = 'https://api.golemio.cz/v2';

export function departureBoardsUrl(names: string[], limit = 10, base = GOLEMIO_BASE): string {
  const query = names.map((n) => `names=${encodeURIComponent(n)}`).join('&');
  return `${base}/pid/departureboards?${query}&limit=${limit}`;
}

/** Reads the answer defensively: unknown or missing fields give null, never an exception. */
export function parseDepartureBoards(payload: unknown): LiveDeparture[] {
  const root = payload as { departures?: unknown[]; stops?: unknown[] } | null;
  const list = Array.isArray(root?.departures) ? root.departures : [];
  const out: LiveDeparture[] = [];
  for (const raw of list) {
    const d = raw as Record<string, any>;
    const line = d.route?.short_name ?? d.route?.shortName;
    if (!line) continue;
    const scheduled = d.departure_timestamp?.scheduled ?? null;
    const predicted = d.departure_timestamp?.predicted ?? null;
    const delay =
      d.delay?.is_available === false
        ? null
        : (d.delay?.seconds ??
          (typeof d.delay?.minutes === 'number' ? d.delay.minutes * 60 : null));
    out.push({
      stop: String(d.stop?.name ?? d.stop?.id ?? ''),
      line: String(line),
      headsign: String(d.trip?.headsign ?? ''),
      scheduled: typeof scheduled === 'string' ? scheduled : null,
      predicted: typeof predicted === 'string' ? predicted : null,
      delaySeconds: typeof delay === 'number' ? delay : null,
    });
  }
  return out;
}

export async function fetchLiveDepartures(
  http: PoliteHttp,
  apiKey: string,
  stopNames: string[],
): Promise<LiveDeparture[]> {
  const payload = await http.json<unknown>(departureBoardsUrl(stopNames), {
    'x-access-token': apiKey,
  });
  return parseDepartureBoards(payload);
}

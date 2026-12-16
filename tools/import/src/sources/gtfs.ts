/**
 * Timetables of the Prague integrated transport (PID): the GTFS file
 * `https://data.pid.cz/PID_GTFS.zip`, licence CC BY 4.0 (docs/pruzkum/verejna-data.md, 6.2).
 *
 * Only what the demo shows is kept: stops of the Beroun district, the lines that
 * call at them, and the departures from those stops.
 */
import { Unzip, UnzipInflate, unzipSync, strFromU8 } from 'fflate';

export function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      out.push(cell);
      cell = '';
    } else cell += ch;
  }
  out.push(cell);
  return out;
}

/** Rows of a small CSV file as objects. */
export function parseCsv(text: string): Record<string, string>[] {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter(Boolean);
  const header = parseCsvLine(lines[0] ?? '');
  return lines.slice(1).map((line) => {
    const cells = parseCsvLine(line);
    return Object.fromEntries(header.map((name, i) => [name, cells[i] ?? '']));
  });
}

export interface GtfsStop {
  id: string;
  name: string;
  lat: number;
  lon: number;
  platform?: string;
}
export interface GtfsRoute {
  id: string;
  shortName: string;
  longName: string;
  /** GTFS route_type: 2 = rail, 3 = bus. */
  type: number;
}
export interface Departure {
  stopId: string;
  routeId: string;
  headsign: string;
  /** `HH:MM:SS`, may be over 24:00:00 for trips after midnight. */
  time: string;
  serviceId: string;
}
export interface Service {
  id: string;
  /** Monday to Sunday. */
  days: boolean[];
  start: string;
  end: string;
  added: string[];
  removed: string[];
}
export interface Transport {
  stops: GtfsStop[];
  routes: GtfsRoute[];
  departures: Departure[];
  services: Service[];
}

export interface GtfsOptions {
  /** A stop belongs to the focus when its name starts with one of these. */
  stopPrefixes: string[];
}

export const DEFAULT_STOP_PREFIXES = [
  'Beroun',
  'Králův Dvůr',
  'Zdice',
  'Hořovice',
  'Karlštejn',
  'Srbsko',
  'Zadní Třebaň',
  'Loděnice',
  'Nižbor',
  'Žebrák',
];

/** Streams the lines of one file out of a zip without holding it all in memory as text. */
function streamFile(zip: Uint8Array, fileName: string, onLine: (line: string) => void): void {
  const decoder = new TextDecoder();
  let rest = '';
  const unzip = new Unzip();
  unzip.register(UnzipInflate);
  unzip.onfile = (file) => {
    if (file.name !== fileName) return;
    file.ondata = (error, chunk, final) => {
      if (error) throw error;
      rest += decoder.decode(chunk, { stream: !final });
      const lines = rest.split('\n');
      rest = lines.pop() ?? '';
      for (const line of lines) onLine(line.replace(/\r$/, ''));
      if (final && rest) {
        onLine(rest.replace(/\r$/, ''));
        rest = '';
      }
    };
    file.start();
  };
  unzip.push(zip, true);
}

const SMALL_FILES = ['stops.txt', 'routes.txt', 'trips.txt', 'calendar.txt', 'calendar_dates.txt'];

export function readGtfs(zip: Uint8Array, options: GtfsOptions): Transport {
  const small = unzipSync(zip, { filter: (file) => SMALL_FILES.includes(file.name) });
  const read = (name: string) => (small[name] ? parseCsv(strFromU8(small[name])) : []);
  const prefixes = options.stopPrefixes.map((p) => p.toLowerCase());

  const stops = read('stops.txt')
    .filter((row) => prefixes.some((p) => row.stop_name?.toLowerCase().startsWith(p)))
    .map<GtfsStop>((row) => ({
      id: row.stop_id as string,
      name: row.stop_name as string,
      lat: Number(row.stop_lat),
      lon: Number(row.stop_lon),
      ...(row.platform_code ? { platform: row.platform_code } : {}),
    }));
  const stopIds = new Set(stops.map((s) => s.id));
  const trips = new Map(read('trips.txt').map((row) => [row.trip_id as string, row] as const));

  const departures: Departure[] = [];
  const usedRoutes = new Set<string>();
  const usedServices = new Set<string>();
  let columns: string[] | null = null;
  streamFile(zip, 'stop_times.txt', (line) => {
    if (!line) return;
    const cells = parseCsvLine(line);
    if (!columns) {
      columns = cells.map((c) => c.replace(/^\uFEFF/, ''));
      return;
    }
    const get = (name: string) => cells[columns?.indexOf(name) ?? -1] ?? '';
    const stopId = get('stop_id');
    if (!stopIds.has(stopId)) return;
    const trip = trips.get(get('trip_id'));
    if (!trip) return;
    departures.push({
      stopId,
      routeId: trip.route_id as string,
      headsign: get('stop_headsign') || (trip.trip_headsign as string) || '',
      time: get('departure_time') || get('arrival_time'),
      serviceId: trip.service_id as string,
    });
    usedRoutes.add(trip.route_id as string);
    usedServices.add(trip.service_id as string);
  });

  const routes = read('routes.txt')
    .filter((row) => usedRoutes.has(row.route_id as string))
    .map<GtfsRoute>((row) => ({
      id: row.route_id as string,
      shortName: row.route_short_name as string,
      longName: row.route_long_name as string,
      type: Number(row.route_type),
    }));

  const added = new Map<string, string[]>();
  const removed = new Map<string, string[]>();
  for (const row of read('calendar_dates.txt')) {
    const target = row.exception_type === '1' ? added : removed;
    const list = target.get(row.service_id as string) ?? [];
    list.push(row.date as string);
    target.set(row.service_id as string, list);
  }
  const services: Service[] = read('calendar.txt')
    .filter((row) => usedServices.has(row.service_id as string))
    .map((row) => ({
      id: row.service_id as string,
      days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(
        (d) => row[d] === '1',
      ),
      start: row.start_date as string,
      end: row.end_date as string,
      added: added.get(row.service_id as string) ?? [],
      removed: removed.get(row.service_id as string) ?? [],
    }));
  return { stops, routes, departures, services };
}

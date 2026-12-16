/**
 * Departures from the timetable (PID GTFS from package 04) and live delays
 * (Golemio, only when package 04 imported them). Pure functions, tested.
 */
import { pragueDate, pragueMinutes, pragueWeekday } from './dates';

export interface Stop {
  id: string;
  name: string;
}
export interface Route {
  id: string;
  shortName: string;
  longName?: string;
  /** GTFS: 2 = rail, 3 = bus. */
  type: number;
}
export interface Departure {
  stopId: string;
  routeId: string;
  headsign: string;
  /** `HH:MM:SS`, may go over 24:00:00. */
  time: string;
  serviceId: string;
}
export interface Service {
  id: string;
  days: boolean[];
  start: string;
  end: string;
  added: string[];
  removed: string[];
}
export interface TransportData {
  stops: Stop[];
  routes: Route[];
  departures: Departure[];
  services: Service[];
}
export interface LiveDeparture {
  stop: string;
  line: string;
  headsign: string;
  scheduled: string | null;
  predicted: string | null;
  delaySeconds: number | null;
}

export interface UpcomingDeparture {
  line: string;
  kind: 'train' | 'bus';
  headsign: string;
  /** Minutes since midnight. */
  minutes: number;
  time: string;
  /** Delay in minutes when live data say so; null when unknown. */
  delayMinutes: number | null;
}

function ymd(date: string): string {
  return date.replaceAll('-', '');
}

export function serviceRunsOn(service: Service, date: string, weekday: number): boolean {
  const day = ymd(date);
  if (service.removed.includes(day)) return false;
  if (service.added.includes(day)) return true;
  return service.days[weekday] === true && service.start <= day && day <= service.end;
}

function toMinutes(time: string): number {
  const [h = '0', m = '0'] = time.split(':');
  return Number(h) * 60 + Number(m);
}

/** Distinct stop names, as people see them. */
export function stopNames(stops: readonly Stop[]): string[] {
  return [...new Set(stops.map((s) => s.name))].sort((a, b) => a.localeCompare(b, 'cs'));
}

/** The next departures from the stop (all platforms with the same name) after `now`. */
export function upcomingDepartures(
  data: TransportData,
  stopName: string,
  now: number,
  live: readonly LiveDeparture[] = [],
  limit = 5,
): UpcomingDeparture[] {
  const ids = new Set(data.stops.filter((s) => s.name === stopName).map((s) => s.id));
  const routes = new Map(data.routes.map((r) => [r.id, r]));
  const services = new Map(data.services.map((s) => [s.id, s]));
  const date = pragueDate(now);
  const weekday = pragueWeekday(now);
  const nowMinutes = pragueMinutes(now);
  const seen = new Set<string>();
  const out: UpcomingDeparture[] = [];
  for (const dep of data.departures) {
    if (!ids.has(dep.stopId)) continue;
    const minutes = toMinutes(dep.time);
    if (minutes < nowMinutes || minutes >= 24 * 60) continue;
    const service = services.get(dep.serviceId);
    if (!service || !serviceRunsOn(service, date, weekday)) continue;
    const route = routes.get(dep.routeId);
    const line = route?.shortName ?? dep.routeId;
    const key = `${line}|${dep.headsign}|${minutes}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
    out.push({
      line,
      kind: route?.type === 2 ? 'train' : 'bus',
      headsign: dep.headsign,
      minutes,
      time,
      delayMinutes: delayFor(live, line, dep.headsign, time),
    });
  }
  out.sort((a, b) => a.minutes - b.minutes);
  return out.slice(0, limit);
}

function delayFor(
  live: readonly LiveDeparture[],
  line: string,
  headsign: string,
  time: string,
): number | null {
  for (const item of live) {
    if (item.line !== line || item.delaySeconds === null || !item.scheduled) continue;
    const scheduled = Date.parse(item.scheduled);
    if (Number.isNaN(scheduled)) continue;
    const minutes = pragueMinutes(scheduled);
    const label = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
    if (label === time && (!item.headsign || item.headsign === headsign)) {
      return Math.round(item.delaySeconds / 60);
    }
  }
  return null;
}

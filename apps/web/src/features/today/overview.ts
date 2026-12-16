/** What the morning overview picks from records. Pure functions, tested. */
import type { BodyOf } from '@beroun/records';
import { DAY_MS, pragueDayStart, pragueWeekday } from './dates';
import { fold } from './storage';

export type EventBody = BodyOf<'event'>;

export interface Timed<T> {
  hash: string;
  body: T;
  startsAt: number;
}

export const STREET_TAG = 'ulice:';

/** Waste collection events carry `ulice:<street>` in their audience (package 04). */
export function isWaste(event: EventBody): boolean {
  return (event.audience ?? []).some((a) => a.startsWith(STREET_TAG));
}

/** The next collections on the street: from `now` on, soonest first. */
export function wasteFor<T extends EventBody>(
  events: readonly Timed<T>[],
  street: string,
  now: number,
  limit = 2,
): Timed<T>[] {
  const wanted = fold(street);
  return events
    .filter(
      (e) =>
        e.startsAt + 4 * 3600_000 >= now &&
        (e.body.audience ?? []).some(
          (a) => a.startsWith(STREET_TAG) && fold(a.slice(STREET_TAG.length)) === wanted,
        ),
    )
    .sort((a, b) => a.startsAt - b.startsAt)
    .slice(0, limit);
}

/** Events (not collections) that start between `from` and `to`. */
export function eventsBetween<T extends EventBody>(
  events: readonly Timed<T>[],
  from: number,
  to: number,
): Timed<T>[] {
  return events
    .filter((e) => !isWaste(e.body) && e.startsAt >= from && e.startsAt < to)
    .sort((a, b) => a.startsAt - b.startsAt);
}

export function mentionsStreet(texts: readonly (string | undefined)[], street: string): boolean {
  const wanted = fold(street);
  return texts.some((text) => !!text && fold(text).includes(wanted));
}

export type DayMode = 'auto' | 'friday' | 'sunday';

/** Which extra card shows: Friday gives the weekend, Sunday the week. The switch overrides the date. */
export function extraCard(mode: DayMode, now: number): 'weekend' | 'week' | null {
  if (mode === 'friday') return 'weekend';
  if (mode === 'sunday') return 'week';
  const weekday = pragueWeekday(now);
  return weekday === 4 ? 'weekend' : weekday === 6 ? 'week' : null;
}

/** Saturday 00:00 to Monday 00:00 following `now` (or the one under way). */
export function weekendRange(now: number): [number, number] {
  const today = pragueDayStart(now);
  const weekday = pragueWeekday(now);
  const toSaturday = weekday <= 5 ? 5 - weekday : 0;
  const start = today + toSaturday * DAY_MS;
  return [pragueDayStart(start + 2 * 3600_000), pragueDayStart(start + 2 * DAY_MS + 2 * 3600_000)];
}

/** Tomorrow 00:00 and seven days on. */
export function weekRange(now: number): [number, number] {
  const tomorrow = pragueDayStart(pragueDayStart(now) + DAY_MS + 3 * 3600_000);
  return [tomorrow, pragueDayStart(tomorrow + 7 * DAY_MS + 3 * 3600_000)];
}

export function todayRange(now: number): [number, number] {
  const start = pragueDayStart(now);
  return [start, pragueDayStart(start + DAY_MS + 3 * 3600_000)];
}

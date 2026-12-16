/** Czech local time helpers. The town is in Europe/Prague whatever the phone says. */
const ZONE = 'Europe/Prague';

function parts(ms: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of new Intl.DateTimeFormat('en-GB', {
    timeZone: ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hourCycle: 'h23',
  }).formatToParts(new Date(ms))) {
    out[part.type] = part.value;
  }
  return out;
}

/** `2026-12-16` in Prague time. */
export function pragueDate(ms: number): string {
  const p = parts(ms);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Minutes since midnight in Prague time. */
export function pragueMinutes(ms: number): number {
  const p = parts(ms);
  return Number(p.hour) * 60 + Number(p.minute);
}

/** 0 = Monday ... 6 = Sunday, in Prague time. */
export function pragueWeekday(ms: number): number {
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(parts(ms).weekday ?? '');
}

export const DAY_MS = 24 * 3600_000;

/** Start (UTC ms) of the Prague day that contains `ms`, found by stepping back. */
export function pragueDayStart(ms: number): number {
  const date = pragueDate(ms);
  let t = ms - pragueMinutes(ms) * 60_000;
  // Daylight saving can make a day 23 or 25 hours long: correct by checking the date.
  while (pragueDate(t) !== date) t += 60_000 * 30;
  while (pragueDate(t - 60_000) === date) t -= 60_000;
  return t;
}

export function formatTime(ms: number): string {
  return new Intl.DateTimeFormat('cs-CZ', {
    timeZone: ZONE,
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

export function formatDay(ms: number): string {
  return new Intl.DateTimeFormat('cs-CZ', {
    timeZone: ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'numeric',
  }).format(new Date(ms));
}

export function formatDateTime(ms: number): string {
  return new Intl.DateTimeFormat('cs-CZ', {
    timeZone: ZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

/**
 * Times in the seed are relative to the moment of the reset, so that
 * "tomorrow's event" is always tomorrow.
 */
export const MIN = 60_000;
export const HOUR = 3_600_000;
export const DAY = 86_400_000;

const ZONE = 'Europe/Prague';

function zoneParts(ms: number): { y: number; m: number; d: number; offsetMs: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(ms));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return {
    y: get('year'),
    m: get('month'),
    d: get('day'),
    offsetMs: asUtc - Math.floor(ms / 1000) * 1000,
  };
}

/**
 * Wall-clock time in Prague: `dayOffset` days from the day of `base`
 * (0 today, 1 tomorrow), at `hour:minute`. Returns UTC milliseconds.
 */
export function pragueTime(base: number, dayOffset: number, hour: number, minute = 0): number {
  const { y, m, d } = zoneParts(base);
  const guess = Date.UTC(y, m - 1, d + dayOffset, hour, minute);
  // Correct by the zone offset at the target moment (handles summer and winter time).
  let result = guess - zoneParts(guess).offsetMs;
  result = guess - zoneParts(result).offsetMs;
  return result;
}

export const iso = (ms: number): string => new Date(ms).toISOString();

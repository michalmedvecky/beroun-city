/** Czech and ISO date reading for scraped pages. */

function pragueOffsetMs(guessUtc: number): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Prague',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(guessUtc));
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return (
    Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second')) - guessUtc
  );
}

/** A wall-clock time in Prague to an ISO instant. */
export function pragueToIso(y: number, mo: number, d: number, h = 0, mi = 0): string {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  return new Date(guess - pragueOffsetMs(guess - pragueOffsetMs(guess))).toISOString();
}

/** `2026-12-20T17:00:00+01:00`, `2026-12-20T17:00` (Prague), `2026-12-20`. Returns an ISO instant or null. */
export function parseIsoLike(value: string): string | null {
  const v = value.trim();
  const m =
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:?\d{2})?)?$/.exec(v);
  if (!m) return null;
  if (m[7]) {
    const t = Date.parse(v.replace(' ', 'T'));
    return Number.isNaN(t) ? null : new Date(t).toISOString();
  }
  return pragueToIso(+m[1]!, +m[2]!, +m[3]!, m[4] ? +m[4] : 0, m[5] ? +m[5] : 0);
}

/** `20. 12. 2026`, `20.12.2026 17:00`, `20. 12. 2026 v 17:30`. */
export function parseCzechDate(value: string): string | null {
  const m = /(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})(?:\D{0,6}(\d{1,2})[:.](\d{2}))?/.exec(value);
  if (!m) return null;
  const [, d, mo, y, h, mi] = m;
  if (+mo! < 1 || +mo! > 12 || +d! < 1 || +d! > 31) return null;
  return pragueToIso(+y!, +mo!, +d!, h ? +h : 0, mi ? +mi : 0);
}

export function parseAnyDate(value: string): string | null {
  return parseIsoLike(value) ?? parseCzechDate(value);
}

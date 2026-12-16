/** Minimal iCalendar reader for the museum's public calendar (VEVENT only). */
import { pragueToIso } from '../dates.js';
import type { EventItem } from '../types.js';

function unfold(text: string): string[] {
  return text
    .replace(/\r\n[ \t]/g, '')
    .replace(/\n[ \t]/g, '')
    .split(/\r?\n/);
}

function unescapeText(value: string): string {
  return value
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
}

/** `20261220T170000Z`, `20261220T170000` (local, Prague) or `20261220` (whole day). */
export function parseIcalDate(value: string): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(value.trim());
  if (!m) return null;
  const [, y, mo, d, h = '00', mi = '00', s = '00', z] = m;
  if (z) return new Date(Date.UTC(+y!, +mo! - 1, +d!, +h, +mi, +s)).toISOString();
  return pragueToIso(+y!, +mo!, +d!, +h, +mi);
}

export function parseIcal(
  text: string,
  options: { sourceName: string; sourceUrl: string; fetchedAt: string; license?: string },
): EventItem[] {
  const events: EventItem[] = [];
  let current: Record<string, { value: string; params: string }> | null = null;
  for (const line of unfold(text)) {
    if (line === 'BEGIN:VEVENT') current = {};
    else if (line === 'END:VEVENT' && current) {
      const title = current.SUMMARY ? unescapeText(current.SUMMARY.value) : '';
      const start = current.DTSTART ? parseIcalDate(current.DTSTART.value) : null;
      if (title && start) {
        const end = current.DTEND ? parseIcalDate(current.DTEND.value) : null;
        const url = current.URL?.value || options.sourceUrl;
        const uid = current.UID?.value;
        events.push({
          title,
          text: current.DESCRIPTION
            ? unescapeText(current.DESCRIPTION.value).slice(0, 5000)
            : undefined,
          startsAt: start,
          endsAt: end && Date.parse(end) > Date.parse(start) ? end : undefined,
          placeName: current.LOCATION ? unescapeText(current.LOCATION.value) : undefined,
          url,
          source: {
            name: options.sourceName,
            url: uid && !current.URL ? `${options.sourceUrl}#${encodeURIComponent(uid)}` : url,
            fetchedAt: options.fetchedAt,
            license: options.license,
          },
        });
      }
      current = null;
    } else if (current) {
      const colon = line.indexOf(':');
      if (colon < 0) continue;
      const [name = '', ...params] = line.slice(0, colon).split(';');
      current[name.toUpperCase()] = { value: line.slice(colon + 1), params: params.join(';') };
    }
  }
  return events;
}

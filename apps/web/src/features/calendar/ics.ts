/** An event as an iCalendar file (RFC 5545), so it can go to the phone calendar. */
import type { BodyOf } from '@beroun/records';

function stamp(iso: string): string {
  return new Date(iso)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

/** Escapes text values: backslash, semicolon, comma and line breaks. */
export function icsText(value: string): string {
  const escapes: Record<string, string> = {
    '\\': '\\\\',
    ';': '\\;',
    ',': '\\,',
    '\n': '\\n',
  };
  return value.replace(
    /\r?\n|[\\;,]/g,
    (match) => escapes[match.endsWith('\n') ? '\n' : match] as string,
  );
}

/** Folds a line to 75 octets as the standard asks. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = '';
  for (const char of line) {
    const limit = parts.length === 0 ? 75 : 74;
    if (encoder.encode(current + char).length > limit) {
      parts.push(current);
      current = char;
    } else current += char;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

export function buildIcs(
  event: BodyOf<'event'>,
  options: { uid: string; now?: Date; url?: string },
): string {
  const end = event.endsAt ?? new Date(Date.parse(event.startsAt) + 3_600_000).toISOString();
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Beroun demo//Neoficialni demo//CS',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${options.uid}@beroun-demo`,
    `DTSTAMP:${stamp((options.now ?? new Date()).toISOString())}`,
    `DTSTART:${stamp(event.startsAt)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${icsText(event.title)}`,
    ...(event.text ? [`DESCRIPTION:${icsText(event.text)}`] : []),
    ...(event.place?.name ? [`LOCATION:${icsText(event.place.name)}`] : []),
    ...((options.url ?? event.source?.url) ? [`URL:${options.url ?? event.source?.url}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

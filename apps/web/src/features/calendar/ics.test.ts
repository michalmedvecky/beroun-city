import { describe, expect, it } from 'vitest';
import { buildIcs, icsText } from './ics';

describe('iCalendar', () => {
  it('writes a valid event with escaped text and UTC times', () => {
    const ics = buildIcs(
      {
        title: 'Trhy, vánoční; s punčem',
        text: 'Řádek 1\nŘádek 2',
        startsAt: '2026-12-20T17:00:00.000Z',
        endsAt: '2026-12-20T20:00:00.000Z',
        place: { name: 'Husovo náměstí' },
      },
      { uid: 'abc', now: new Date('2026-12-16T10:00:00Z') },
    );
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0')).toBe(true);
    expect(ics).toContain('DTSTART:20261220T170000Z');
    expect(ics).toContain('DTEND:20261220T200000Z');
    expect(ics).toContain('SUMMARY:Trhy\\, vánoční\\; s punčem');
    expect(ics).toContain('DESCRIPTION:Řádek 1\\nŘádek 2');
    expect(ics).toContain('LOCATION:Husovo náměstí');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('folds long lines to 75 octets and gives a default hour', () => {
    const ics = buildIcs(
      { title: 'x'.repeat(200), startsAt: '2026-12-20T17:00:00.000Z' },
      { uid: 'abc' },
    );
    for (const line of ics.split('\r\n')) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(ics).toContain('DTEND:20261220T180000Z');
    expect(icsText('a\\b')).toBe('a\\\\b');
  });
});

import { describe, expect, it } from 'vitest';
import {
  eventsBetween,
  extraCard,
  isWaste,
  mentionsStreet,
  todayRange,
  wasteFor,
  weekRange,
  weekendRange,
  type EventBody,
  type Timed,
} from './overview';

const NOW = Date.parse('2026-12-16T08:00:00.000Z'); // Wednesday 09:00 in Prague
const at = (iso: string) => Date.parse(iso);

function event(hash: string, startsAt: string, extra: Partial<EventBody> = {}): Timed<EventBody> {
  return { hash, startsAt: at(startsAt), body: { title: hash, startsAt, ...extra } as EventBody };
}

describe('Dnes v Berouně: výběr', () => {
  const events = [
    event('svoz-plzenska', '2026-12-17T05:00:00.000Z', {
      audience: ['ulice:Plzeňská', 'ulice:Česká'],
    }),
    event('svoz-pozdeji', '2026-12-24T05:00:00.000Z', { audience: ['ulice:Plzeňská'] }),
    event('svoz-jinde', '2026-12-17T05:00:00.000Z', { audience: ['ulice:Bezručova'] }),
    event('svoz-minuly', '2026-12-10T05:00:00.000Z', { audience: ['ulice:Plzeňská'] }),
    event('trhy', '2026-12-16T16:00:00.000Z'),
    event('sobota', '2026-12-19T10:00:00.000Z'),
    event('nedele', '2026-12-20T10:00:00.000Z'),
    event('pondeli', '2026-12-21T10:00:00.000Z'),
  ];

  it('svoz najde podle ulice bez ohledu na diakritiku a řadí od nejbližšího', () => {
    expect(wasteFor(events, 'plzenska', NOW).map((e) => e.hash)).toEqual([
      'svoz-plzenska',
      'svoz-pozdeji',
    ]);
    expect(wasteFor(events, 'Bezručova', NOW).map((e) => e.hash)).toEqual(['svoz-jinde']);
    expect(wasteFor(events, 'Neexistující', NOW)).toEqual([]);
  });

  it('svoz není akce dne', () => {
    expect(isWaste(events[0]!.body)).toBe(true);
    const [from, to] = todayRange(NOW);
    expect(eventsBetween(events, from, to).map((e) => e.hash)).toEqual(['trhy']);
  });

  it('víkend a týden mají správné hranice', () => {
    const [from, to] = weekendRange(NOW);
    expect(eventsBetween(events, from, to).map((e) => e.hash)).toEqual(['sobota', 'nedele']);
    const [wFrom, wTo] = weekRange(at('2026-12-20T09:00:00.000Z'));
    expect(eventsBetween(events, wFrom, wTo).map((e) => e.hash)).toEqual(['pondeli']);
  });

  it('v pátek je víkend, v neděli týden, přepínač to přebije', () => {
    expect(extraCard('auto', at('2026-12-18T09:00:00.000Z'))).toBe('weekend');
    expect(extraCard('auto', at('2026-12-20T09:00:00.000Z'))).toBe('week');
    expect(extraCard('auto', NOW)).toBeNull();
    expect(extraCard('friday', NOW)).toBe('weekend');
    expect(extraCard('sunday', NOW)).toBe('week');
  });

  it('uzavírku pozná podle ulice v textu', () => {
    expect(mentionsStreet(['Zahořanská', 'Ukázková uzavírka'], 'zahoranska')).toBe(true);
    expect(mentionsStreet([undefined, 'Odstávka vody'], 'Plzeňská')).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { medvedHref, parseSse, townHallHref } from './api';
import { speakable } from './voice';

describe('Medvěd v klientovi', () => {
  it('rozdělí proud událostí a nechá nedočtený konec na příště', () => {
    const { events, rest } = parseSse(
      'event: delta\ndata: {"type":"delta","text":"Ahoj [1]"}\n\nevent: done\ndata: {"type":"do',
    );
    expect(events).toEqual([{ type: 'delta', text: 'Ahoj [1]' }]);
    expect(rest).toBe('event: done\ndata: {"type":"do');
  });

  it('odkazy pro jiné plochy a pro radnici', () => {
    expect(medvedHref('Kdy jede vlak?')).toBe('/app/medved?q=Kdy%20jede%20vlak%3F');
    expect(medvedHref()).toBe('/app/medved');
    expect(townHallHref({ title: 'Lávka', text: 'Kdy opraví lávku?' })).toBe(
      '/app/urad/zeptej-se?dotaz=L%C3%A1vka&text=Kdy+oprav%C3%AD+l%C3%A1vku%3F',
    );
  });

  it('nahlas nečte čísla zdrojů ani odkazy', () => {
    expect(speakable('Jede S7 [1][2]. Víc na https://pid.cz/x')).toBe('Jede S7 . Víc na');
  });
});

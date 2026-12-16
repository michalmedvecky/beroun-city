import { describe, expect, it } from 'vitest';
import { FEES, ZONES, feeDue, isPlate, normalizePlate, ticketPrice } from './rules';

describe('pravidla peněženky', () => {
  it('cena se zaokrouhluje nahoru podle zóny', () => {
    const [a, , c] = ZONES as [(typeof ZONES)[0], (typeof ZONES)[0], (typeof ZONES)[0]];
    expect(ticketPrice(a, 60)).toBe(40);
    expect(ticketPrice(a, 30)).toBe(20);
    expect(ticketPrice(c, 30)).toBe(5);
    expect(ticketPrice(c, 45)).toBe(8);
  });

  it('SPZ se sjednotí a krátká nebo prázdná neprojde', () => {
    expect(normalizePlate(' 1ab-2345 ')).toBe('1AB2345');
    expect(isPlate(normalizePlate('1ab 2345'))).toBe(true);
    expect(isPlate('12')).toBe(false);
    expect(isPlate('')).toBe(false);
  });

  it('splatnost je poslední den měsíce a počítá dny do ní', () => {
    const now = Date.parse('2026-12-16T10:00:00.000Z');
    const dog = feeDue(FEES[0]!, now);
    expect(dog.due).toBe('2026-12-31');
    expect(dog.period).toBe('2026');
    expect(dog.daysLeft).toBe(15);
    const waste = feeDue(FEES[1]!, now);
    expect(waste.due).toBe('2027-01-31');
    expect(waste.period).toBe('2027');
    expect(waste.daysLeft).toBe(46);
  });
});

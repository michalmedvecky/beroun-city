import { describe, expect, it } from 'vitest';
import { decodePayload, encodePayload, lifetimeWords, previewOf, safeHref } from './payload';

describe('message payload', () => {
  it('survives encode and decode, with a card', () => {
    const payload = {
      v: 1 as const,
      t: 'card' as const,
      card: { kind: 'place', title: 'Sraz u lávky', lat: 49.96, lon: 14.07 },
      text: 'Tady.',
    };
    expect(decodePayload(encodePayload(payload))).toEqual(payload);
    expect(previewOf(payload)).toBe('Sraz u lávky: Tady.');
  });

  it('shows anything that is not the demo format as plain text', () => {
    expect(decodePayload('Ahoj, vrtačka je volná.')).toEqual({
      v: 1,
      t: 'text',
      text: 'Ahoj, vrtačka je volná.',
    });
    expect(decodePayload('{"v":2}')).toMatchObject({ t: 'text' });
    expect(decodePayload('123')).toMatchObject({ t: 'text', text: '123' });
  });

  it('says the lifetime in words and links only inside the app', () => {
    expect(lifetimeWords(30 * 86400)).toBe('30 dnech');
    expect(lifetimeWords(5)).toBe('5 sekundách');
    expect(safeHref('/app/trh/abc')).toBe('/app/trh/abc');
    expect(safeHref('https://example.org')).toBeNull();
    expect(safeHref('//evil.example')).toBeNull();
  });
});

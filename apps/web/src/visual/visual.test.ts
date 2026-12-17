import { describe, expect, it } from 'vitest';
import { fillFor } from './Cover';
import { emojiFor } from './emoji';
import { placeIdFor } from './placePhoto';

describe('picture theme helpers', () => {
  it('finds the guide place a venue names, and nothing for an unknown venue', () => {
    expect(placeIdFor('Muzeum Českého krasu, Husovo náměstí')).toBe('muzeum-ceskeho-krasu');
    expect(placeIdFor('Husovo náměstí')).toBe('husovo-namesti');
    expect(placeIdFor('Sraz u Plzeňské brány')).toBe('plzenska-brana');
    expect(placeIdFor('lávka u nádraží')).toBe('nadrazi-beroun');
    expect(placeIdFor('Kavárna Nanečisto')).toBeUndefined();
    expect(placeIdFor(undefined)).toBeUndefined();
  });

  it('keeps the fill of a card stable and within the six fills', () => {
    expect(fillFor('feed')).toBe(fillFor('feed'));
    for (const key of ['a', 'feed', 'market', 'club:xyz', '']) {
      expect(fillFor(key)).toBeGreaterThanOrEqual(1);
      expect(fillFor(key)).toBeLessThanOrEqual(6);
    }
  });

  it('picks an emoji from the title, or the fallback', () => {
    expect(emojiFor('Koncert U Hvězdy', '📅')).toBe('🎵');
    expect(emojiFor('Něco úplně jiného', '📅')).toBe('📅');
  });
});

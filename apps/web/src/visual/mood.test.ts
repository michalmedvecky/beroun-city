import { describe, expect, it } from 'vitest';
import { iconForEmoji } from '@beroun/ui';
import { moodForHour } from './mood';

describe('time of day of the drawings', () => {
  it('picks the colours by the hour', () => {
    expect(moodForHour(7)).toBe('morning');
    expect(moodForHour(12)).toBe('day');
    expect(moodForHour(16)).toBe('dusk');
    expect(moodForHour(22)).toBe('night');
    expect(moodForHour(3)).toBe('night');
  });
});

describe('icons for emoji', () => {
  it('maps the emoji of the navigation to drawn icons, with or without the variation selector', () => {
    expect(iconForEmoji('🐻')).toBe('bear');
    expect(iconForEmoji('🏛️')).toBe('landmark');
    expect(iconForEmoji('🏛')).toBe('landmark');
    expect(iconForEmoji('🦄')).toBeUndefined();
  });
});

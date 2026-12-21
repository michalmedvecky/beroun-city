import { describe, expect, it } from 'vitest';
import { iconForEmoji } from '@beroun/ui';
import { isFloodAlert, moodForHour } from './Landscape';

describe('drawn landscape', () => {
  it('picks the sky by the hour', () => {
    expect(moodForHour(7)).toBe('morning');
    expect(moodForHour(12)).toBe('day');
    expect(moodForHour(16)).toBe('dusk');
    expect(moodForHour(22)).toBe('night');
    expect(moodForHour(3)).toBe('night');
  });

  it('floods the river only for a warning about the river', () => {
    expect(isFloodAlert({ level: 'warning', title: 'Zvýšená hladina Berounky', text: '' })).toBe(
      true,
    );
    expect(isFloodAlert({ level: 'info', title: 'Zvýšená hladina Berounky', text: '' })).toBe(
      false,
    );
    expect(isFloodAlert({ level: 'danger', title: 'Uzavírka Plzeňské', text: '' })).toBe(false);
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

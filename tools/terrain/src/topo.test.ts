import { describe, expect, it } from 'vitest';
import { crop, levels, smooth } from './topo';

describe('terrain contours', () => {
  // A cone: 0 at the edges, 100 in the middle of a 21 × 21 grid.
  const size = 21;
  const data = Array.from({ length: size * size }, (_, i) => {
    const r = Math.floor(i / size) - 10;
    const c = (i % size) - 10;
    return Math.max(0, 100 - 10 * Math.hypot(r, c));
  });
  const grid = { width: size, height: size, data };

  it('draws one closed ring per level of a single hill', () => {
    const out = levels(grid, [20, 50, 80], 1);
    expect(out.map((l) => l.height)).toEqual([20, 50, 80]);
    for (const level of out) {
      expect(level.d.startsWith('M')).toBe(true);
      expect(level.d.match(/Z/g)).toHaveLength(1);
    }
    // Higher levels enclose smaller areas: shorter paths.
    expect(out[2]!.d.length).toBeLessThan(out[0]!.d.length);
  });

  it('crops and smooths without changing the size', () => {
    const part = crop(grid, 5, 5, 10, 8);
    expect(part.width).toBe(10);
    expect(part.data).toHaveLength(80);
    expect(smooth(part).data).toHaveLength(80);
  });
});

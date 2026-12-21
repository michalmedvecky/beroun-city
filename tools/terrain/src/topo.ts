/**
 * Pure maths of the terrain picture: a height grid cut out of a larger one, and
 * its contour lines as SVG paths. No network, no files.
 */
import { contours } from 'd3-contour';

/** A height grid: heights in metres row by row, row 0 is the northern edge. */
export interface Grid {
  width: number;
  height: number;
  data: Float32Array | number[];
}

/** A rectangle of the grid, in cells. */
export function crop(grid: Grid, col: number, row: number, width: number, height: number): Grid {
  const data: number[] = [];
  for (let r = row; r < row + height; r += 1) {
    for (let c = col; c < col + width; c += 1) data.push(grid.data[r * grid.width + c] ?? 0);
  }
  return { width, height, data };
}

/** Light smoothing (3 × 3 box, twice), so 12 m cells do not draw as stairs. */
export function smooth(grid: Grid, passes = 2): Grid {
  let src = Array.from(grid.data);
  for (let p = 0; p < passes; p += 1) {
    const out = new Array<number>(src.length);
    for (let r = 0; r < grid.height; r += 1) {
      for (let c = 0; c < grid.width; c += 1) {
        let sum = 0;
        let n = 0;
        for (let dr = -1; dr <= 1; dr += 1) {
          for (let dc = -1; dc <= 1; dc += 1) {
            const rr = r + dr;
            const cc = c + dc;
            if (rr < 0 || cc < 0 || rr >= grid.height || cc >= grid.width) continue;
            sum += src[rr * grid.width + cc] ?? 0;
            n += 1;
          }
        }
        out[r * grid.width + c] = sum / n;
      }
    }
    src = out;
  }
  return { width: grid.width, height: grid.height, data: src };
}

export interface Level {
  /** Height in metres. */
  height: number;
  /** Area above this height as one SVG path (even-odd fill); its outline is the contour line. */
  d: string;
}

/** Contour levels: for each height, the area above it as an SVG path. */
export function levels(grid: Grid, heights: readonly number[], keepEvery = 2): Level[] {
  const shapes = contours()
    .size([grid.width, grid.height])
    .smooth(true)
    .thresholds([...heights])(Array.from(grid.data));
  return shapes.map((shape) => ({
    height: shape.value,
    d: shape.coordinates
      .flatMap((polygon) => polygon)
      .filter((ring) => ring.length > 6)
      .map(
        (ring) =>
          'M' +
          ring
            .filter((_, i) => i % keepEvery === 0)
            .map(([x, y]) => `${round(x)} ${round(y)}`)
            .join('L') +
          'Z',
      )
      .join(''),
  }));
}

function round(v: number | undefined): string {
  return (Math.round((v ?? 0) * 10) / 10).toString();
}

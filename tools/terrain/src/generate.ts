/**
 * Builds the terrain picture of Beroun from open elevation data of ČÚZK and
 * writes it into the web client:
 *
 *   apps/web/src/visual/terrain/topo.json     contour levels of the valley for the big picture
 *   apps/web/src/visual/terrain/contours.svg  contour lines around Městská hora for dark cards
 *
 * Run by hand (pnpm terrain); the output is committed. Data: ČÚZK, digital
 * terrain model DMR 5G, open data under CC BY 4.0.
 */
import { fromArrayBuffer } from 'geotiff';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crop, levels, smooth, type Grid } from './topo';

const SERVICE = 'https://ags.cuzk.gov.cz/arcgis2/rest/services';
const OUT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../apps/web/src/visual/terrain',
);

/** Valley of Beroun in S-JTSK (EPSG:5514): west, south, east, north; metres; cell size. */
const VALLEY = { west: -778_000, south: -1_059_000, east: -760_000, north: -1_048_000, cell: 12 };

/**
 * The big picture: 6.2 × 4.1 km with the old town in the middle. The Berounka
 * comes from the north, Litavka from the south-west, they meet below the town.
 */
const PICTURE = { col: 470, row: 260, width: 520, height: 340 };
/** Husovo náměstí and Městská hora in cells of the picture. */
const MARKS = {
  square: { x: 239, y: 171, label: 'Husovo náměstí' },
  hill: { x: 192, y: 175, label: 'Městská hora' },
};
/** Dark cards: around Městská hora and the old town. */
const CARD = { col: 560, row: 300, width: 300, height: 200 };

async function fetchGrid(area: typeof VALLEY): Promise<Grid> {
  const width = Math.round((area.east - area.west) / area.cell);
  const height = Math.round((area.north - area.south) / area.cell);
  const params = new URLSearchParams({
    bbox: `${area.west},${area.south},${area.east},${area.north}`,
    bboxSR: '5514',
    imageSR: '5514',
    size: `${width},${height}`,
    format: 'tiff',
    pixelType: 'F32',
    interpolation: 'RSP_BilinearInterpolation',
    f: 'image',
  });
  const res = await fetch(`${SERVICE}/dmr5g/ImageServer/exportImage?${params}`);
  if (!res.ok) throw new Error(`DMR 5G: HTTP ${res.status}`);
  const tiff = await fromArrayBuffer(await res.arrayBuffer());
  const image = await tiff.getImage();
  const [raster] = (await image.readRasters()) as unknown as Float32Array[];
  if (!raster || image.getWidth() !== width || image.getHeight() !== height) {
    throw new Error('DMR 5G: unexpected raster');
  }
  return { width, height, data: raster };
}

function range(from: number, to: number, step: number): number[] {
  const out: number[] = [];
  for (let v = from; v < to; v += step) out.push(v);
  return out;
}

function cardSvg(grid: Grid): string {
  const part = smooth(crop(grid, CARD.col, CARD.row, CARD.width, CARD.height));
  const paths = levels(part, range(215, 440, 6), 3).map((l) => `<path d="${l.d}"/>`);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD.width} ${CARD.height}" preserveAspectRatio="xMidYMid slice" fill="none" stroke="#ffffff" stroke-width="0.7">\n` +
    `<!-- Vrstevnice po 6 m, okolí Městské hory v Berouně. Zdroj: ČÚZK, DMR 5G, CC BY 4.0. -->\n` +
    paths.join('\n') +
    '\n</svg>\n'
  );
}

async function main() {
  console.log('Stahuji výškopis ČÚZK (DMR 5G)…');
  const valley = await fetchGrid(VALLEY);
  const picture = smooth(crop(valley, PICTURE.col, PICTURE.row, PICTURE.width, PICTURE.height));
  const topo = levels(picture, range(210, 470, 5), 3);
  await mkdir(OUT, { recursive: true });
  await writeFile(
    resolve(OUT, 'topo.json'),
    JSON.stringify({
      source: 'ČÚZK, DMR 5G, CC BY 4.0',
      area: 'údolí Berounky a Litavky kolem Berouna, 6,2 × 4,1 km, sever nahoře',
      width: PICTURE.width,
      height: PICTURE.height,
      marks: MARKS,
      levels: topo,
    }) + '\n',
  );
  await writeFile(resolve(OUT, 'contours.svg'), cardSvg(valley));
  console.log(`Hotovo: ${OUT}`);
}

await main();

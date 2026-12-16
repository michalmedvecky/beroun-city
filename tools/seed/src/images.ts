/**
 * Illustrations for the picture theme, drawn by the seed itself (no photos, no
 * licences to track). Plain PNG: gradient sky, hills, a sun or a moon, water.
 */
import { crc32, deflateSync } from 'node:zlib';

export interface ImageSpec {
  id: string;
  alt: string;
  sky: [number, number, number];
  ground: [number, number, number];
  accent: [number, number, number];
  /** 0 = hills, 1 = water, 2 = rooftops */
  shape: 0 | 1 | 2;
}

export const IMAGE_SPECS: readonly ImageSpec[] = [
  {
    id: 'river',
    alt: 'Kreslená ilustrace: řeka a kopce při západu slunce (vygenerovaný obrázek)',
    sky: [255, 214, 170],
    ground: [58, 110, 150],
    accent: [255, 120, 70],
    shape: 1,
  },
  {
    id: 'forest',
    alt: 'Kreslená ilustrace: zelené kopce a světlé nebe (vygenerovaný obrázek)',
    sky: [196, 232, 222],
    ground: [52, 120, 84],
    accent: [250, 236, 160],
    shape: 0,
  },
  {
    id: 'town',
    alt: 'Kreslená ilustrace: střechy domů před soumrakem (vygenerovaný obrázek)',
    sky: [160, 180, 236],
    ground: [88, 70, 110],
    accent: [255, 232, 130],
    shape: 2,
  },
  {
    id: 'meadow',
    alt: 'Kreslená ilustrace: louka a slunce (vygenerovaný obrázek)',
    sky: [190, 228, 250],
    ground: [120, 176, 72],
    accent: [255, 210, 70],
    shape: 0,
  },
  {
    id: 'lake',
    alt: 'Kreslená ilustrace: jezero za ranní mlhy (vygenerovaný obrázek)',
    sky: [226, 236, 244],
    ground: [96, 150, 176],
    accent: [255, 255, 255],
    shape: 1,
  },
  {
    id: 'dusk',
    alt: 'Kreslená ilustrace: fialový soumrak nad střechami (vygenerovaný obrázek)',
    sky: [120, 96, 170],
    ground: [44, 40, 74],
    accent: [255, 170, 120],
    shape: 2,
  },
  {
    id: 'autumn',
    alt: 'Kreslená ilustrace: podzimní kopce (vygenerovaný obrázek)',
    sky: [252, 224, 190],
    ground: [176, 98, 52],
    accent: [250, 190, 80],
    shape: 0,
  },
  {
    id: 'winter',
    alt: 'Kreslená ilustrace: zimní řeka a sníh (vygenerovaný obrázek)',
    sky: [214, 226, 244],
    ground: [130, 160, 200],
    accent: [255, 255, 255],
    shape: 1,
  },
];

function mix(a: number[], b: number[], t: number): number[] {
  return [0, 1, 2].map((i) => Math.round((a[i] as number) * (1 - t) + (b[i] as number) * t));
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([length, body, crc]);
}

export function renderImage(spec: ImageSpec, width = 480, height = 300): Uint8Array {
  const rows: Buffer[] = [];
  const horizon = Math.round(height * 0.62);
  for (let y = 0; y < height; y++) {
    const row = Buffer.alloc(1 + width * 3);
    for (let x = 0; x < width; x++) {
      let rgb: number[];
      const wave = Math.sin(x / 38) * 14 + Math.sin(x / 15 + spec.shape) * 5;
      const roof = Math.floor(x / 40) % 2 === 0 ? 0 : 18;
      const edge =
        spec.shape === 0
          ? horizon + wave
          : spec.shape === 1
            ? horizon + 6
            : horizon - roof - (x % 40 < 4 ? 10 : 0);
      if (y < edge) {
        rgb = mix(spec.sky, [255, 255, 255], (y / height) * 0.35);
        const dx = x - width * 0.72;
        const dy = y - height * 0.26;
        if (dx * dx + dy * dy < 34 * 34) rgb = spec.accent;
      } else {
        const t = (y - edge) / (height - edge + 1);
        rgb = mix(spec.ground, [0, 0, 0], t * 0.35);
        if (spec.shape === 1 && (y + Math.floor(x / 30)) % 11 === 0)
          rgb = mix(rgb, spec.accent, 0.35);
      }
      row[1 + x * 3] = rgb[0] as number;
      row[2 + x * 3] = rgb[1] as number;
      row[3 + x * 3] = rgb[2] as number;
    }
    rows.push(row);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // RGB
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', header),
      chunk('IDAT', deflateSync(Buffer.concat(rows), { level: 9 })),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
}

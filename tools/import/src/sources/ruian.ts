/**
 * Address points of the town from RÚIAN (ČÚZK), licence CC BY 4.0, source "ČÚZK".
 *
 * The exchange format of RÚIAN (VDP, CSV with the semicolon) has columns such as
 * "Název obce", "Název ulice", "Číslo domovní", "Číslo orientační", "PSČ",
 * "Souřadnice Y", "Souřadnice X" in S-JTSK. The column names are matched loosely
 * (no diacritics, any case). The download address of the file depends on the date
 * and is not verified: give a downloaded file (`--ruian-file`) or an address
 * (RUIAN_CSV_URL), see tools/import/README.md.
 */
import { unzipSync } from 'fflate';
import { sjtskToWgs84 } from './krovak.js';

export interface Address {
  /** Code of the address point (Kód ADM). */
  id: string;
  label: string;
  street: string;
  /** "123/4a" or "123" (č. p. / č. or.). */
  number: string;
  postalCode: string;
  part: string;
  municipality: string;
  lat: number;
  lon: number;
}

function normalize(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^\uFEFF/, '')
    .toLowerCase()
    .trim();
}

function splitSemicolon(line: string): string[] {
  const out: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ';') {
      out.push(cell);
      cell = '';
    } else cell += ch;
  }
  out.push(cell);
  return out;
}

/** The part of the map where Beroun and its surroundings lie; coordinates outside mean a wrong conversion. */
export const BEROUN_AREA = { minLat: 49.8, maxLat: 50.1, minLon: 13.8, maxLon: 14.35 };

export interface RuianOptions {
  municipality: string;
  /** Allowed area: addresses outside it stop the import (a sign of a wrong conversion). */
  area?: typeof BEROUN_AREA;
}

export function parseRuianCsv(text: string, options: RuianOptions): Address[] {
  const lines = text.split(/\r?\n/).filter(Boolean);
  const header = splitSemicolon(lines[0] ?? '').map(normalize);
  const col = (...names: string[]) =>
    header.findIndex((h) => names.some((n) => h === n || h.includes(n)));
  const index = {
    id: col('kod adm'),
    municipality: col('nazev obce'),
    part: col('nazev casti obce'),
    street: col('nazev ulice'),
    house: col('cislo domovni'),
    orientation: col('cislo orientacni'),
    letter: col('znak cisla orientacniho'),
    postal: col('psc'),
    y: col('souradnice y'),
    x: col('souradnice x'),
  };
  for (const [name, i] of Object.entries(index)) {
    if (i < 0 && !['part', 'street', 'orientation', 'letter'].includes(name)) {
      throw new Error(
        `V souboru z RÚIAN chybí sloupec pro „${name}“. Přečtené sloupce: ${header.join(', ')}`,
      );
    }
  }
  const area = options.area ?? BEROUN_AREA;
  const out: Address[] = [];
  for (const line of lines.slice(1)) {
    const c = splitSemicolon(line);
    const get = (i: number) => (i >= 0 ? (c[i] ?? '').trim() : '');
    if (normalize(get(index.municipality)) !== normalize(options.municipality)) continue;
    const x = Number(get(index.x).replace(',', '.'));
    const y = Number(get(index.y).replace(',', '.'));
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const { lat, lon } = sjtskToWgs84(x, y);
    if (lat < area.minLat || lat > area.maxLat || lon < area.minLon || lon > area.maxLon) {
      throw new Error(
        `Adresa ${get(index.id)} vyšla mimo okolí města (${lat.toFixed(4)}, ${lon.toFixed(4)}). Převod souřadnic je špatně, nic neukládám.`,
      );
    }
    const street = get(index.street);
    const house = get(index.house);
    const orientation = get(index.orientation)
      ? `${get(index.orientation)}${get(index.letter)}`
      : '';
    const number = orientation ? `${house}/${orientation}` : house;
    const part = get(index.part);
    out.push({
      id: get(index.id),
      label: `${street || part} ${number}, ${options.municipality}`,
      street,
      number,
      postalCode: get(index.postal),
      part,
      municipality: options.municipality,
      lat: Math.round(lat * 1e6) / 1e6,
      lon: Math.round(lon * 1e6) / 1e6,
    });
  }
  return out;
}

/** The CSV out of a downloaded file: plain text or a zip with one CSV in it. */
export function csvFromBytes(bytes: Uint8Array): string {
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const files = unzipSync(bytes);
    const name = Object.keys(files).find((f) => f.toLowerCase().endsWith('.csv'));
    if (!name) throw new Error('V zipu z RÚIAN není žádný soubor CSV.');
    return new TextDecoder('utf-8').decode(files[name]);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

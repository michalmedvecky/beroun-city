/**
 * Real photographs for the fictional world: a few freely licensed pictures of
 * Beroun and its surroundings from Wikimedia Commons, the same ones the guide
 * shows. They are downloaded once into the data folder (never into git) and each
 * carries its author and licence in the description, which the app shows under
 * the picture. Without a network the seed falls back to its drawn illustrations.
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface SeedPhoto {
  bytes: Uint8Array;
  mimeType: string;
  alt: string;
}

interface GuidePhoto {
  file: string;
  thumbUrl: string;
  author: string;
  license: string;
}
interface GuidePlace {
  id: string;
  name: { cs: string };
  photos: GuidePhoto[];
}

/** Places whose first photo the seed uses, in the order of the image slots. */
const PLACE_IDS = [
  'husovo-namesti',
  'berounka-reka',
  'plzenska-brana',
  'mestska-hora',
  'karlstejn-hrad',
  'muzeum-ceskeho-krasu',
  'konepruske-jeskyne',
  'prazska-brana',
  'velka-amerika',
  'svaty-jan-klaster',
  'nadrazi-beroun',
  'tetin-zamek',
] as const;

const GUIDE_PLACES = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../apps/web/src/features/guide/content/places.json',
);

/** Wikimedia asks automated clients to say what they are. */
const USER_AGENT = 'CityPlatformDemo/1.0 (open-source municipal demo; seed photos)';

/** The caption prefix the app recognises as a credited photograph. */
export const PHOTO_ALT_PREFIX = 'Foto: ';

export function photoAlt(placeName: string, photo: Pick<GuidePhoto, 'author' | 'license'>): string {
  return `${PHOTO_ALT_PREFIX}${placeName}. Autor: ${photo.author}, ${photo.license}, Wikimedia Commons`;
}

/**
 * Loads the photos, from the cache in `dir` or from the network. A photo that
 * cannot be loaded is `null` at its position, so the caller keeps a drawing there.
 */
export async function loadSeedPhotos(
  dir: string,
  log: (line: string) => void = () => undefined,
): Promise<(SeedPhoto | null)[]> {
  let places: GuidePlace[];
  try {
    places = JSON.parse(await readFile(GUIDE_PLACES, 'utf8')) as GuidePlace[];
  } catch {
    return [];
  }
  await mkdir(dir, { recursive: true });
  const result: (SeedPhoto | null)[] = [];
  let downloaded = 0;
  for (const id of PLACE_IDS) {
    const place = places.find((p) => p.id === id);
    const photo = place?.photos[0];
    if (!place || !photo) {
      result.push(null);
      continue;
    }
    const file = join(dir, `${id}.jpg`);
    try {
      let bytes: Uint8Array;
      if (existsSync(file)) {
        bytes = await readFile(file);
      } else {
        const response = await fetch(photo.thumbUrl, {
          headers: { 'user-agent': USER_AGENT },
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        bytes = new Uint8Array(await response.arrayBuffer());
        // A JPEG starts with FF D8; anything else is an error page.
        if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('not a JPEG');
        await writeFile(file, bytes);
        downloaded += 1;
      }
      result.push({ bytes, mimeType: 'image/jpeg', alt: photoAlt(place.name.cs, photo) });
    } catch (error) {
      log(`Fotku ${id} se nepodařilo načíst (${(error as Error).message}), zůstane kresba.`);
      result.push(null);
    }
  }
  const loaded = result.filter(Boolean).length;
  log(`Fotky z Wikimedia Commons: ${loaded} z ${PLACE_IDS.length} (nově staženo ${downloaded}).`);
  return result;
}

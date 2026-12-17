import { useEffect, useState } from 'react';
import type { GuidePhoto, GuidePlace } from '../features/guide/types';

/**
 * Words in a place name that point to a place of the guide. Only places that the
 * text names, so a photo always shows the venue itself and never a random view.
 */
const KEYWORDS: readonly (readonly [RegExp, string])[] = [
  [/muzeum českého krasu|muzeum, husovo/i, 'muzeum-ceskeho-krasu'],
  [/husovo náměstí/i, 'husovo-namesti'],
  [/plzeňsk[áé] brán|horní brán/i, 'plzenska-brana'],
  [/pražsk[áé] brán|dolní brán/i, 'prazska-brana'],
  [/městsk[áé] hor/i, 'mestska-hora'],
  [/nádraží beroun|u nádraží|lávka u nádraží/i, 'nadrazi-beroun'],
  [/berounk|nábřeží|lávk|řeka/i, 'berounka-reka'],
  [/králův dvůr, náves|nádraží králův dvůr/i, 'nadrazi-kralu-dvur'],
  [/karlštejn/i, 'karlstejn-hrad'],
  [/koněprus/i, 'konepruske-jeskyne'],
  [/velká amerika/i, 'velka-amerika'],
  [/svatý jan|sv\. jan/i, 'svaty-jan-klaster'],
  [/tetín/i, 'tetin-zamek'],
];

export interface PlacePhoto {
  place: GuidePlace;
  photo: GuidePhoto;
}

/** The guide place a text names, by id, or undefined. Pure, so it can be tested. */
export function placeIdFor(text: string | undefined): string | undefined {
  if (!text) return undefined;
  return KEYWORDS.find(([pattern]) => pattern.test(text))?.[1];
}

let guide: Promise<{ placeById: (id: string) => GuidePlace | undefined }> | null = null;

/**
 * Photo of the place a text names, from the guide (Wikimedia Commons, with author
 * and licence). The guide data loads only when a picture is wanted.
 */
export function usePlacePhoto(text: string | undefined, enabled = true): PlacePhoto | null {
  const id = enabled ? placeIdFor(text) : undefined;
  const [found, setFound] = useState<{ id: string; value: PlacePhoto | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    let live = true;
    guide ??= import('../features/guide/data');
    void guide.then((data) => {
      const place = data.placeById(id);
      const photo = place?.photos[0];
      if (live) setFound({ id, value: place && photo ? { place, photo } : null });
    });
    return () => {
      live = false;
    };
  }, [id]);
  return id && found?.id === id ? found.value : null;
}

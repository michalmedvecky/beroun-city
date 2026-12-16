/** Settings of package 08 from the environment. Everything is optional. */
export interface TodayConfig {
  map: {
    /** Raster tile template, e.g. `https://tile.openstreetmap.org/{z}/{x}/{y}.png`. Null: no tiles. */
    tileUrl: string | null;
    attribution: string;
    maxZoom: number;
  };
  push: {
    publicKey: string | null;
    privateKey: string | null;
    subject: string;
    /** Hour (Prague time) from which the morning overview notification may go out. */
    morningHour: number;
  };
}

export const DEFAULT_ATTRIBUTION = '© přispěvatelé OpenStreetMap';

function validTileUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.replace('{z}', '0').replace('{x}', '0').replace('{y}', '0'));
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return raw;
  } catch {
    throw new Error(`Neplatná hodnota MAP_TILE_URL: ${raw}`);
  }
}

export function readTodayConfig(env: NodeJS.ProcessEnv = process.env): TodayConfig {
  const hour = Number(env.PUSH_MORNING_HOUR ?? 7);
  return {
    map: {
      tileUrl: validTileUrl(env.MAP_TILE_URL),
      attribution: env.MAP_TILE_ATTRIBUTION || DEFAULT_ATTRIBUTION,
      maxZoom: Number(env.MAP_MAX_ZOOM ?? 18) || 18,
    },
    push: {
      publicKey: env.VAPID_PUBLIC_KEY || null,
      privateKey: env.VAPID_PRIVATE_KEY || null,
      subject: env.VAPID_SUBJECT || 'mailto:demo@example.org',
      morningHour: Number.isFinite(hour) && hour >= 0 && hour < 24 ? hour : 7,
    },
  };
}

/** Origin of the tile server, the only third-party host the client may talk to. Null without tiles. */
export function tileOrigin(env: NodeJS.ProcessEnv = process.env): string | null {
  const tileUrl = validTileUrl(env.MAP_TILE_URL);
  if (!tileUrl) return null;
  // Subdomain placeholders such as {s} cannot be expressed as one origin; use the first form.
  return new URL(tileUrl.replace(/\{[a-z]\}/g, 'a').replace(/\{[^}]+\}/g, '0')).origin;
}

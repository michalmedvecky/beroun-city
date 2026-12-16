/**
 * Wikimedia Commons helpers for the district guide (package 11).
 *
 * Pure functions: reading the `imageinfo` + `extmetadata` answer of the Commons API,
 * deciding whether a licence is free, stripping HTML from the author line.
 * The network part is in `fetch-photos.ts`.
 */

export interface GuidePhoto {
  /** File title on Commons, e.g. `File:Karlštejn.jpg`. */
  file: string;
  /** Thumbnail address on upload.wikimedia.org (500 px wide, a standard Commons size). */
  thumbUrl: string;
  width: number;
  height: number;
  /** Author as the file page gives it, plain text. */
  author: string;
  /** Short licence name, e.g. `CC BY-SA 4.0`. */
  license: string;
  licenseUrl: string | null;
  /** The file page on Commons. */
  sourceUrl: string;
  /** Short caption in the language of the file page, may be empty. */
  caption: string;
}

export interface CommonsImageInfo {
  url?: string;
  thumburl?: string;
  thumbwidth?: number;
  thumbheight?: number;
  width?: number;
  height?: number;
  mime?: string;
  descriptionurl?: string;
  extmetadata?: Record<string, { value?: string } | undefined>;
}

export interface CommonsPage {
  title?: string;
  imageinfo?: CommonsImageInfo[];
  coordinates?: { lat: number; lon: number; primary?: string }[];
}

/** Licences the guide accepts. Everything else is skipped, never guessed. */
const FREE = [
  /^cc0\b/i,
  /^cc[ -]by(?![ -]nc)(?![ -]nd)\b/i,
  /^cc[ -]by-sa\b/i,
  /^public domain\b/i,
  /^pd\b/i,
  /^pd-/i,
  /^free art licen[sc]e\b/i,
  /^fal\b/i,
];

export function isFreeLicense(name: string | undefined): boolean {
  if (!name) return false;
  const text = name.trim();
  if (/\b(nc|nd)\b/i.test(text)) return false;
  return FREE.some((re) => re.test(text));
}

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
};

export function stripHtml(html: string | undefined): string {
  if (!html) return '';
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:amp|lt|gt|quot|nbsp|#39);/g, (entity) => ENTITIES[entity] ?? entity)
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Turns one Commons file page into a photo, or null when it cannot be used:
 * not a JPEG or PNG, too small, no thumbnail, licence not free, or no author.
 * A photo without author or licence is never produced.
 */
/**
 * Thumbnail address built from the original: `…/commons/a/ab/Name.jpg` becomes
 * `…/commons/thumb/a/ab/Name.jpg/500px-Name.jpg`. Only the host upload.wikimedia.org is used.
 */
/** Commons only serves standard thumbnail sizes (20, 40, 60, 120, 250, 330, 500, 960, 1280, ...). */
export const THUMB_WIDTH = 500;

export function thumbFromOriginal(original: string, width = THUMB_WIDTH): string | null {
  const bare = original.split('?')[0] ?? original;
  const match =
    /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/([0-9a-f]\/[0-9a-f]{2})\/([^/]+)$/.exec(
      bare,
    );
  if (!match) return null;
  const [, dir, name] = match;
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${dir}/${name}/${width}px-${name}`;
}

export function photoFromPage(page: CommonsPage, minWidth = 800): GuidePhoto | null {
  const info = page.imageinfo?.[0];
  if (!page.title || !info || !info.url || !info.descriptionurl) return null;
  if (info.mime !== 'image/jpeg' && info.mime !== 'image/png') return null;
  if (!info.width || !info.height || info.width < minWidth) return null;
  const meta = info.extmetadata ?? {};
  const license = stripHtml(meta.LicenseShortName?.value);
  const author = stripHtml(meta.Artist?.value);
  // "No machine-readable author provided" is Commons' placeholder, not an author.
  if (!isFreeLicense(license) || !author || /no machine-readable author/i.test(author)) return null;
  const thumbUrl = thumbFromOriginal(info.url);
  if (!thumbUrl) return null;
  const width = Math.min(THUMB_WIDTH, info.width);
  return {
    file: page.title,
    thumbUrl,
    width,
    height: Math.round((info.height / info.width) * width),
    author,
    license,
    licenseUrl: meta.LicenseUrl?.value || null,
    sourceUrl: info.descriptionurl,
    caption: stripHtml(meta.ObjectName?.value).slice(0, 140),
  };
}

/** Median of the points, so one wrongly tagged file does not move a place. */
export function medianPoint(
  points: readonly { lat: number; lon: number }[],
): { lat: number; lon: number } | null {
  if (!points.length) return null;
  const mid = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)] ?? 0;
  };
  return { lat: mid(points.map((p) => p.lat)), lon: mid(points.map((p) => p.lon)) };
}

/** Is the point inside a box around the district? Guards against bad coordinates. */
export function inDistrictBox(p: { lat: number; lon: number }): boolean {
  return p.lat > 49.7 && p.lat < 50.05 && p.lon > 13.6 && p.lon < 14.35;
}

import { describe, expect, it } from 'vitest';
import { checkGuide, readGuideData } from './check-guide.js';
import {
  isFreeLicense,
  medianPoint,
  photoFromPage,
  stripHtml,
  thumbFromOriginal,
  type CommonsPage,
} from './commons.js';

const page = (
  over: Partial<CommonsPage['imageinfo'] extends (infer I)[] | undefined ? I : never> = {},
) =>
  ({
    title: 'File:Test.jpg',
    imageinfo: [
      {
        url: 'https://upload.wikimedia.org/wikipedia/commons/4/4c/Test.jpg',
        descriptionurl: 'https://commons.wikimedia.org/wiki/File:Test.jpg',
        mime: 'image/jpeg',
        width: 3000,
        height: 2000,
        extmetadata: {
          Artist: { value: '<a href="//commons.wikimedia.org/wiki/User:X">Jana X</a>' },
          LicenseShortName: { value: 'CC BY-SA 4.0' },
          LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0' },
          ObjectName: { value: 'Test &amp; hrad' },
        },
        ...over,
      },
    ],
  }) satisfies CommonsPage;

describe('Commons helpers (synthetic fixtures)', () => {
  it('accepts free licences only', () => {
    for (const ok of [
      'CC0',
      'CC BY 4.0',
      'CC BY-SA 3.0',
      'Public domain',
      'Free Art License 1.3',
    ]) {
      expect(isFreeLicense(ok), ok).toBe(true);
    }
    for (const bad of ['CC BY-NC 4.0', 'CC BY-ND 2.0', 'All rights reserved', '', undefined]) {
      expect(isFreeLicense(bad), String(bad)).toBe(false);
    }
  });

  it('strips html from the author', () => {
    expect(stripHtml('<a href="x">Jana &amp; Petr</a>')).toBe('Jana & Petr');
  });

  it('builds a photo with author, licence and links', () => {
    const photo = photoFromPage(page());
    expect(photo).toMatchObject({
      author: 'Jana X',
      license: 'CC BY-SA 4.0',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Test.jpg',
      thumbUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4c/Test.jpg/500px-Test.jpg',
      caption: 'Test & hrad',
    });
  });

  it('rejects a photo without author, with a non-free licence, small or not a photo', () => {
    const meta = (extmetadata: Record<string, { value: string }>) => page({ extmetadata });
    expect(photoFromPage(meta({ LicenseShortName: { value: 'CC BY 4.0' } }))).toBeNull();
    expect(
      photoFromPage(meta({ Artist: { value: 'A' }, LicenseShortName: { value: 'CC BY-NC 4.0' } })),
    ).toBeNull();
    expect(photoFromPage(meta({ Artist: { value: 'A' } }))).toBeNull();
    expect(photoFromPage(page({ width: 300 }))).toBeNull();
    expect(photoFromPage(page({ mime: 'image/svg+xml' }))).toBeNull();
  });

  it('only builds thumbnails on upload.wikimedia.org', () => {
    expect(thumbFromOriginal('https://example.org/a.jpg')).toBeNull();
  });

  it('takes the median point', () => {
    expect(
      medianPoint([
        { lat: 1, lon: 1 },
        { lat: 2, lon: 2 },
        { lat: 90, lon: 90 },
      ]),
    ).toEqual({ lat: 2, lon: 2 });
  });
});

describe('guide data checker', () => {
  const place = (id: string) => ({
    id,
    name: { cs: 'a', en: 'a' },
    text: { cs: 'a', en: 'a' },
    access: { cs: 'a', en: 'a' },
    municipality: 'Beroun',
    groups: ['families'],
    location: { lat: 49.96, lon: 14.07 },
    locationSource: 'estimate',
    sources: [{ name: 'S', url: 'https://example.org/' }],
    photos: [],
  });

  it('fails for a photo without author or licence and for a place without source', () => {
    const bad = {
      ...place('x'),
      sources: [],
      photos: [
        {
          file: 'File:A.jpg',
          thumbUrl: 'https://upload.wikimedia.org/a',
          sourceUrl: 'https://commons.wikimedia.org/wiki/File:A.jpg',
        },
      ],
    };
    const problems = checkGuide([bad], [], 1).join('\n');
    expect(problems).toContain('nemá autora');
    expect(problems).toContain('nemá licenci');
    expect(problems).toContain('chybí zdroj');
  });

  it('fails for a municipality outside the district', () => {
    const outside = { ...place('k'), municipality: 'Křivoklát' };
    expect(checkGuide([outside], [], 1).join('\n')).toContain('není v okrese Beroun');
  });

  it('passes for the real guide data', () => {
    const { places, trips } = readGuideData();
    expect(checkGuide(places, trips)).toEqual([]);
  });
});

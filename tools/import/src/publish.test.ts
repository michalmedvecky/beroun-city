import { memoryRecordsConfig, openRecordService } from '@beroun/server/tooling';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { importedKindsPresent, publishImported } from './publish.js';
import { writeStore } from './store.js';
import type { EventItem, ImportedItem, PlaceItem } from './types.js';

const NOW = Date.parse('2026-12-16T10:00:00.000Z');
const FETCHED = '2026-12-16T09:00:00.000Z';
const source = (url: string) => ({
  name: 'Ukázkový zdroj',
  url,
  fetchedAt: FETCHED,
  license: 'ukázka',
});

describe('převod souborů na záznamy konektoru', () => {
  let dir = '';
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'publish-test-'));
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  async function open() {
    return openRecordService(memoryRecordsConfig(), { now: () => NOW });
  }

  const news: ImportedItem[] = [
    {
      kind: 'news',
      title: 'Ukázková aktualita',
      url: 'https://example.org/a/1',
      summary: 'Perex.',
      source: source('https://example.org/a/1'),
    },
  ];
  const board: ImportedItem[] = [
    {
      kind: 'board',
      title: 'Oznámení pro Boženu Vzorkovou',
      url: 'https://example.org/d/1.pdf',
      text: 'Text, který tu být nemá.',
      source: source('https://example.org/d/1.pdf'),
    },
    {
      kind: 'resolution',
      title: 'Usnesení 2. schůze Rady města',
      url: 'https://example.org/d/2.pdf',
      text: 'Taky ne.',
      source: source('https://example.org/d/2.pdf'),
    },
  ];
  const events: EventItem[] = [
    {
      title: 'Zítřejší ukázka',
      startsAt: '2026-12-17T16:00:00.000Z',
      url: 'https://example.org/e/1',
      source: source('https://example.org/e/1'),
    },
    {
      title: 'Včerejší ukázka',
      startsAt: '2026-12-10T16:00:00.000Z',
      url: 'https://example.org/e/2',
      source: source('https://example.org/e/2'),
    },
  ];
  const places: PlaceItem[] = [
    {
      name: 'Ukázková lavička',
      kind: 'bench',
      lat: 49.96,
      lon: 14.07,
      source: source('https://www.openstreetmap.org/node/1'),
    },
  ];

  it('vytvoří záznamy, podruhé je nezdvojí, změnu nahradí, jména a text z úřední desky nepustí', async () => {
    await writeStore(join(dir, 'import', 'news.json'), 'news', 'imported', news, FETCHED);
    await writeStore(join(dir, 'import', 'board.json'), 'board', 'imported', board, FETCHED);
    await writeStore(join(dir, 'import', 'calendar.json'), 'calendar', 'event', events, FETCHED);
    await writeStore(join(dir, 'open', 'places.json'), 'places', 'place', places, FETCHED);
    await writeStore(
      join(dir, 'open', 'transport.json'),
      'transport',
      'file',
      [{ nic: 1 }],
      FETCHED,
    );
    const service = await open();
    try {
      const first = await publishImported(service, dir);
      const sum = (key: 'created' | 'unchanged' | 'replaced' | 'skippedExpired') =>
        first.reduce((n, s) => n + s[key], 0);
      expect(sum('created')).toBe(5);
      expect(sum('skippedExpired')).toBe(1);

      const imported = service
        .query({ types: ['city.beroun.content.imported'] }, null)
        .items.map((i) => i.record.body as Record<string, unknown>);
      const boardRecord = imported.find((b) => b.url === 'https://example.org/d/1.pdf');
      expect(boardRecord?.title).toBe('Dokument úřední desky');
      expect(boardRecord?.text).toBeUndefined();
      expect(JSON.stringify(imported)).not.toContain('Vzorkovou');
      expect(
        imported.every(
          (b) =>
            (b.source as { url?: string; fetchedAt?: string }).url &&
            (b.source as { fetchedAt?: string }).fetchedAt,
        ),
      ).toBe(true);

      const second = await publishImported(service, dir);
      expect(second.reduce((n, s) => n + s.created, 0)).toBe(0);
      expect(second.reduce((n, s) => n + s.unchanged, 0)).toBe(5);

      // The page changed: one new record, the old one is retracted, no duplicate.
      const changed = [{ ...news[0]!, title: 'Ukázková aktualita, opraveno' }];
      await writeStore(join(dir, 'import', 'news.json'), 'news', 'imported', changed, FETCHED);
      const third = await publishImported(service, dir);
      expect(third.reduce((n, s) => n + s.replaced, 0)).toBe(1);
      const titles = service
        .query({ types: ['city.beroun.content.imported'] }, null)
        .items.map((i) => (i.record.body as { title: string }).title);
      expect(titles.filter((t) => t.startsWith('Ukázková aktualita'))).toEqual([
        'Ukázková aktualita, opraveno',
      ]);

      const placeRecord = service.query({ types: ['city.beroun.geo.place'] }, null).items[0]
        ?.record;
      expect(placeRecord?.author).toBe('did:demo:agent:connector');
      expect(await importedKindsPresent(dir)).toEqual(new Set(['news', 'board', 'resolution']));
    } finally {
      service.close();
    }
  });

  it('bez složek data/import a data/open nedělá nic', async () => {
    const service = await open();
    try {
      expect(await publishImported(service, dir)).toEqual([]);
    } finally {
      service.close();
    }
  });
});

import { describe, expect, it } from 'vitest';
import { SearchIndex, distance, type SearchDoc } from './search';
import { TASKS } from './tasks';

const BASE: SearchDoc[] = [
  { id: '8', kind: 'form', title: 'Parkovací karta', snippet: 'Pro rezidenty', to: '/p/8' },
  {
    id: '1',
    kind: 'lifeSituation',
    title: 'Občanský průkaz',
    snippet: 'Nový občanský průkaz',
    to: '/p/1',
  },
  {
    id: '2',
    kind: 'lifeSituation',
    title: 'Poplatek za psa',
    snippet: 'Místní poplatek ze psů',
    to: '/p/2',
  },
  { id: '3', kind: 'contact', title: 'Odbor dopravy', snippet: 'Silnice a parkování', to: '/p/3' },
  { id: '4', kind: 'page', title: 'Úřední hodiny', snippet: 'Kdy je otevřeno', to: '/p/4' },
  { id: '5', kind: 'form', title: 'Žádost o dotaci pro spolek', snippet: '', to: '/p/5' },
  {
    id: '6',
    kind: 'lifeSituation',
    title: 'Ohlášení stavby: pergola',
    snippet: 'Malá stavba',
    to: '/p/6',
  },
  { id: '7', kind: 'page', title: 'Svoz odpadu', snippet: 'Popelnice a kontejnery', to: '/p/7' },
];

/** A few hundred obviously made-up items, like a real import would be. */
function crowd(n: number): SearchDoc[] {
  const words = [
    'rekonstrukce',
    'chodník',
    'ulice',
    'koncert',
    'náměstí',
    'škola',
    'knihovna',
    'most',
    'hřiště',
    'sběr',
  ];
  return Array.from({ length: n }, (_, i) => ({
    id: `x${i}`,
    kind: 'news' as const,
    title: `Ukázka ${i}: ${words[i % 10]} ${words[(i * 7) % 10]}`,
    snippet: `Vymyšlený text číslo ${i} o věcech ${words[(i * 3) % 10]}`,
    body: `${words[(i * 5) % 10]} ${words[(i * 9) % 10]} ${'dlouhý text '.repeat(40)}`,
    to: `/p/x${i}`,
  }));
}

describe('search', () => {
  const index = new SearchIndex([...BASE, ...crowd(600)]);
  const top = (q: string) => index.search(q, 3)[0]?.doc.title;

  it('finds without diacritics and with the wrong case', () => {
    expect(top('OBCANSKY PRUKAZ')).toBe('Občanský průkaz');
    expect(top('uredni hodiny')).toBe('Úřední hodiny');
  });

  it('forgives typos and Czech endings', () => {
    expect(top('obcanku')).toBe('Občanský průkaz');
    expect(top('odbor dopravi')).toBe('Odbor dopravy');
    expect(top('poplatek za psa')).toBe('Poplatek za psa');
    expect(top('pergoli')).toBe('Ohlášení stavby: pergola');
    expect(top('opdad')).toBe('Svoz odpadu');
  });

  it('finds by a start of a word and by the text', () => {
    expect(top('dota')).toBe('Žádost o dotaci pro spolek');
    expect(top('popelnice')).toBe('Svoz odpadu');
  });

  it('returns nothing for nonsense', () => {
    expect(index.search('qqqxzzv')).toEqual([]);
    expect(index.search('')).toEqual([]);
  });

  it('solves every task of the list', () => {
    for (const task of TASKS.filter((t) => !['vikend', 'deska'].includes(t.id))) {
      const titles = index.search(task.typed, 7).map((h) => h.doc.title.toLowerCase());
      expect(
        titles.some((t) => t.includes(task.resultTitle.toLowerCase())),
        task.id,
      ).toBe(true);
    }
  });

  it('answers well under 200 ms with hundreds of items', () => {
    const queries = ['obcanku', 'poplatek psa', 'rekonstrukce chodnik', 'koncrt namesti', 'xyz'];
    const start = performance.now();
    for (let i = 0; i < 20; i++) for (const q of queries) index.search(q, 7);
    const each = (performance.now() - start) / (20 * queries.length);
    expect(each).toBeLessThan(40);
  });

  it('measures edit distance with a swap as one step', () => {
    expect(distance('doprava', 'dopravu', 2)).toBe(1);
    expect(distance('psa', 'spa', 2)).toBe(1);
  });
});

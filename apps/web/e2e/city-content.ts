/**
 * Synthetic content for the city web tests: obviously made up, signed by the
 * connector agent like the real import would be. Nothing here comes from the
 * website of the town.
 */
import { agentDid, createRecord, signerFromSeed, type BodyOf } from '@beroun/records';
import { E2E_ACCESS_CODE, E2E_CONNECTOR_SEED } from '../playwright.config';

type Imported = BodyOf<'imported'>;
const MARK = 'Smyšlená ukázka pro test';

function source(path: string) {
  return {
    name: MARK,
    url: `https://example.org/smyslena-ukazka/${path}`,
    fetchedAt: new Date().toISOString(),
    license: 'smyšlené, bez licence',
  };
}

function item(kind: string, slug: string, title: string, summary = '', text = ''): Imported {
  return {
    kind,
    title: `${title} (smyšlená ukázka)`,
    url: `https://example.org/smyslena-ukazka/${slug}`,
    summary: summary || undefined,
    text: text || undefined,
    publishedAt: new Date(Date.now() - 3 * 86400_000).toISOString(),
    source: source(slug),
  } as Imported;
}

export const CONTENT: Imported[] = [
  item(
    'lifeSituation',
    'obcanka',
    'Občanský průkaz',
    'Vymyšlený postup, jak vyřídit nový občanský průkaz.',
    'Potřebuješ starý doklad a jednu fotografii.\nPoplatek je zdarma, vymyšlený.\nJdi na Odbor dopravy, vymyšlený odbor.',
  ),
  item(
    'lifeSituation',
    'pes',
    'Poplatek za psa',
    'Vymyšlený popis místního poplatku.',
    'Potřebuješ číslo čipu psa.\nPoplatek je 200 Kč ročně, číslo je vymyšlené.',
  ),
  item(
    'lifeSituation',
    'pergola',
    'Chci postavit pergolu',
    'Vymyšlený postup pro drobnou stavbu.',
    'Potřebuješ jednoduchý výkres.',
  ),
  item(
    'contact',
    'doprava',
    'Ukázkový kontakt: Odbor dopravy',
    'Vymyšlený kontakt na odbor.',
    'Úřední hodiny: pondělí 8:00 až 17:00 (vymyšlené)\nTelefon: 000 000 000 (vymyšlený)',
  ),
  item('page', 'hodiny', 'Úřední hodiny', 'Vymyšlená stránka o tom, kdy je otevřeno.'),
  item('form', 'dotace', 'Žádost o dotaci pro spolek', 'Vymyšlený formulář.'),
  item('form', 'parkovani', 'Parkovací karta pro rezidenty', 'Vymyšlený formulář.'),
  item('page', 'odpad', 'Svoz odpadu', 'Vymyšlený kalendář svozu popelnic.'),
  item('page', 'povinne-1', 'Rozpočet města, ukázka', 'Vymyšlená povinná informace.'),
  item('news', 'aktualita-1', 'Ukázková aktualita: lavička u řeky', 'Vymyšlená zpráva.'),
  item('news', 'aktualita-2', 'Ukázková aktualita: koncert na náměstí', 'Vymyšlená pozvánka.'),
  item('news', 'aktualita-3', 'Ukázková aktualita: nová linka', 'Vymyšlená zpráva.'),
  {
    ...item(
      'board',
      'deska-1',
      'Ukázkový dokument úřední desky',
      'TAJNY TEXT, KTERY SE NESMI UKAZAT',
    ),
    text: 'TAJNY TEXT, KTERY SE NESMI UKAZAT',
  },
  item('resolution', 'usneseni-1', 'Ukázkové usnesení rady č. 1'),
  {
    ...item(
      'openData',
      'smlouva-1',
      'Dodávka lavičky',
      'Hodnota bez DPH: 120 000 Kč. Protistrana: Smyšlená firma s.r.o.. Zdroj: Hlídač státu',
    ),
    url: 'https://example.org/smyslena-ukazka/hlidac/smlouva-1',
    source: {
      name: 'Hlídač státu (smyšlený vzorek)',
      url: 'https://example.org/smyslena-ukazka/hlidac/smlouva-1',
      fetchedAt: new Date().toISOString(),
      license: 'CC BY 4.0, Zdroj: Hlídač státu',
    },
  },
  {
    ...item(
      'openData',
      'smlouva-2',
      'Oprava chodníku',
      'Hodnota bez DPH: 80 000 Kč. Protistrana: Další smyšlená firma s.r.o.. Zdroj: Hlídač státu',
    ),
    url: 'https://example.org/smyslena-ukazka/hlidac/smlouva-2',
    source: {
      name: 'Hlídač státu (smyšlený vzorek)',
      url: 'https://example.org/smyslena-ukazka/hlidac/smlouva-2',
      fetchedAt: new Date().toISOString(),
      license: 'CC BY 4.0, Zdroj: Hlídač státu',
    },
  },
];

const WORDS = [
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

/** Hundreds of filler items, so lists and search are tried at the size of a real import. */
export function crowd(n: number): Imported[] {
  return Array.from({ length: n }, (_, i) =>
    item(
      i % 5 === 0 ? 'page' : 'news',
      `davka-${i}`,
      `Ukázka č. ${i}: ${WORDS[i % 10]} ${WORDS[(i * 7) % 10]}`,
      `Vymyšlený text ${i} o věcech ${WORDS[(i * 3) % 10]}.`,
    ),
  );
}

function saturday(): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + ((6 - d.getUTCDay() + 7) % 7 || 7));
  d.setUTCHours(14, 0, 0, 0);
  return d;
}

export async function seedCityContent(baseURL: string, crowdSize = 250): Promise<void> {
  const login = await fetch(`${baseURL}/api/access`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: E2E_ACCESS_CODE }),
  });
  const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
  const signer = await signerFromSeed(E2E_CONNECTOR_SEED);
  const post = async (type: 'imported' | 'event', body: unknown) => {
    const clean = JSON.parse(JSON.stringify(body)) as never;
    const record = await createRecord(type, clean, {
      instance: 'beroun',
      author: agentDid('connector'),
      signer,
    });
    const res = await fetch(`${baseURL}/api/records`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify(record),
    });
    if (!res.ok) throw new Error(`POST /api/records ${res.status}: ${await res.text()}`);
  };
  for (const body of [...CONTENT, ...crowd(crowdSize)]) await post('imported', body);
  const sat = saturday();
  const events = [
    ['Víkendový trh na náměstí (smyšlená ukázka)', sat],
    ['Nedělní procházka podél řeky (smyšlená ukázka)', new Date(sat.getTime() + 86400_000)],
    ['Beseda v knihovně (smyšlená ukázka)', new Date(Date.now() + 2 * 86400_000)],
  ] as const;
  for (const [title, startsAt] of events) {
    await post('event', {
      title,
      startsAt: startsAt.toISOString(),
      place: { name: 'Husovo náměstí (vymyšlené)' },
      source: source(`akce-${title.length}`),
    });
  }
}

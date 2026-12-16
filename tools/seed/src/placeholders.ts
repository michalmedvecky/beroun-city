/**
 * Placeholders for the imported content of the town website, used only when the
 * real import has not been run. They say loudly that they are made up and point
 * at example.org, so nobody takes them for the town's words.
 */
import { DAY, HOUR } from './time.js';
import type { World } from './world.js';

export type PlaceholderKind =
  'news' | 'page' | 'lifeSituation' | 'form' | 'contact' | 'resolution' | 'board';

const MARK = 'Smyšlená ukázka, nepochází z webu města';

const ITEMS: Record<PlaceholderKind, { title: string; summary: string }[]> = {
  news: [
    {
      title: 'Ukázková aktualita: nová lavička u řeky',
      summary: 'Vymyšlená zpráva, která ukazuje, jak vypadá aktualita na webu města.',
    },
    {
      title: 'Ukázková aktualita: změna otevírací doby infocentra',
      summary: 'Vymyšlená zpráva o otevírací době. Skutečné informace najdeš na webu města.',
    },
    {
      title: 'Ukázková aktualita: jarní úklid města',
      summary: 'Vymyšlená pozvánka na společný úklid.',
    },
    {
      title: 'Ukázková aktualita: rekonstrukce chodníku',
      summary: 'Vymyšlená zpráva o opravě chodníku, bez skutečných dat.',
    },
    { title: 'Ukázková aktualita: koncert na náměstí', summary: 'Vymyšlená pozvánka na koncert.' },
    { title: 'Ukázková aktualita: nová autobusová linka', summary: 'Vymyšlená zpráva o dopravě.' },
  ],
  page: [
    {
      title: 'Ukázková stránka: kontakty na úřad',
      summary: 'Vymyšlený přehled kontaktů, jaký by našel návštěvník na webu města.',
    },
    {
      title: 'Ukázková stránka: turistické informace',
      summary: 'Vymyšlená stránka pro návštěvníky.',
    },
    {
      title: 'Ukázková stránka: organizace města',
      summary: 'Vymyšlená stránka o městských organizacích.',
    },
  ],
  lifeSituation: [
    {
      title: 'Ukázková životní situace: Stěhuji se do města',
      summary: 'Vymyšlený postup, co zařídit po přestěhování.',
    },
    {
      title: 'Ukázková životní situace: Potřebuji nový občanský průkaz',
      summary: 'Vymyšlený postup krok za krokem.',
    },
    {
      title: 'Ukázková životní situace: Chci postavit pergolu',
      summary: 'Vymyšlený postup pro ohlášení malé stavby.',
    },
  ],
  form: [
    {
      title: 'Ukázkový formulář: žádost o dotaci pro spolek',
      summary: 'Vymyšlený formulář. Skutečné formuláře najdeš na webu města.',
    },
    { title: 'Ukázkový formulář: ohlášení drobné stavby', summary: 'Vymyšlený formulář.' },
  ],
  contact: [
    {
      title: 'Ukázkový kontakt: Odbor dopravy',
      summary: 'Vymyšlený kontakt na odbor, bez jmen úředníků.',
    },
    {
      title: 'Ukázkový kontakt: Odbor životního prostředí',
      summary: 'Vymyšlený kontakt na odbor, bez jmen úředníků.',
    },
    { title: 'Ukázkový kontakt: Městská knihovna', summary: 'Vymyšlený kontakt.' },
  ],
  resolution: [
    {
      title: 'Ukázkové usnesení rady č. 1',
      summary: 'Vymyšlený odkaz na usnesení. Žádný text, jen název.',
    },
    {
      title: 'Ukázkové usnesení zastupitelstva č. 2',
      summary: 'Vymyšlený odkaz na usnesení. Žádný text, jen název.',
    },
    {
      title: 'Ukázkové usnesení rady č. 3',
      summary: 'Vymyšlený odkaz na usnesení. Žádný text, jen název.',
    },
  ],
  board: [
    {
      title: 'Ukázkový dokument úřední desky č. 1',
      summary: 'Vymyšlený odkaz. Jen název a datum, žádný text ani jména.',
    },
    {
      title: 'Ukázkový dokument úřední desky č. 2',
      summary: 'Vymyšlený odkaz. Jen název a datum, žádný text ani jména.',
    },
  ],
};

export async function seedPlaceholders(w: World, kinds: readonly PlaceholderKind[]): Promise<void> {
  let n = 0;
  for (const kind of kinds) {
    for (const [i, item] of (ITEMS[kind] ?? []).entries()) {
      n++;
      const at = w.t0 - (i + 1) * 5 * HOUR;
      const url = `https://example.org/smyslena-ukazka/${kind}/${i + 1}`;
      await w.agent(
        'connector',
        'imported',
        {
          kind,
          title: `${item.title} (smyšlená ukázka)`,
          url,
          summary: item.summary,
          publishedAt: new Date(at - 2 * DAY).toISOString(),
          lang: 'cs',
          source: {
            name: MARK,
            url,
            fetchedAt: new Date(w.t0).toISOString(),
            license: 'smyšlené, bez licence',
          },
        },
        { at, instance: 'beroun', expiresAt: w.t0 + 300 * DAY },
      );
    }
  }
  w.counts.set('placeholders', n);
}

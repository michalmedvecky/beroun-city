/**
 * Institutions of the demo. Names of the town's real institutions are real
 * (the town hall, the library, the museum); the people inside are made up.
 * Clubs, businesses and the school are made up completely and say so.
 */
import type { InstanceId } from './people.js';

export interface InstitutionSpec {
  slug: string;
  instance: InstanceId;
  name: string;
  kind: 'office' | 'department' | 'school' | 'library' | 'museum' | 'club' | 'business' | 'other';
  description: string;
  parent?: string;
  url?: string;
  /** True when the whole institution is made up (name and all). */
  fictional: boolean;
}

const NOTE = ' Smyšlená instituce z dema.';

export const INSTITUTIONS: readonly InstitutionSpec[] = [
  {
    slug: 'mu-beroun',
    instance: 'beroun',
    name: 'Městský úřad Beroun',
    kind: 'office',
    description: 'Úřad města. V demu v něm pracují jen smyšlení lidé.',
    fictional: false,
  },
  {
    slug: 'odbor-dopravy',
    instance: 'beroun',
    name: 'Odbor dopravy',
    kind: 'department',
    parent: 'mu-beroun',
    description: 'Silnice, parkování, městská doprava, dopravní značení.',
    fictional: false,
  },
  {
    slug: 'odbor-zivotniho-prostredi',
    instance: 'beroun',
    name: 'Odbor životního prostředí',
    kind: 'department',
    parent: 'mu-beroun',
    description: 'Zeleň, odpady, ovzduší, voda.',
    fictional: false,
  },
  {
    slug: 'odbor-stavebni',
    instance: 'beroun',
    name: 'Stavební úřad',
    kind: 'department',
    parent: 'mu-beroun',
    description: 'Stavební povolení, ohlášení, kolaudace.',
    fictional: false,
  },
  {
    slug: 'odbor-skolstvi-kultury-sportu',
    instance: 'beroun',
    name: 'Odbor školství, kultury a sportu',
    kind: 'department',
    parent: 'mu-beroun',
    description: 'Školy, kultura, sport, dotace spolkům.',
    fictional: false,
  },
  {
    slug: 'odbor-socialni',
    instance: 'beroun',
    name: 'Odbor sociálních věcí',
    kind: 'department',
    parent: 'mu-beroun',
    description: 'Pomoc rodinám, seniorům a lidem v tíživé situaci.',
    fictional: false,
  },
  {
    slug: 'odbor-spravy-majetku',
    instance: 'beroun',
    name: 'Odbor správy majetku',
    kind: 'department',
    parent: 'mu-beroun',
    description: 'Městské budovy, pozemky, lavičky a hřiště.',
    fictional: false,
  },
  {
    slug: 'knihovna',
    instance: 'beroun',
    name: 'Městská knihovna Beroun',
    kind: 'library',
    description: 'Půjčování knih, deskových her a čteček, besedy a dílny.',
    url: 'https://www.knihovnaberoun.cz/',
    fictional: false,
  },
  {
    slug: 'muzeum',
    instance: 'beroun',
    name: 'Muzeum Českého krasu',
    kind: 'museum',
    description: 'Geologie, archeologie a Geopark Barrandien.',
    url: 'http://muzeum-beroun.cz/',
    fictional: false,
  },
  {
    slug: 'mkc',
    instance: 'beroun',
    name: 'Městské kulturní centrum Beroun',
    kind: 'other',
    description: 'Kino, galerie, klubová scéna a letní scéna.',
    url: 'https://mkcberoun.cz/',
    fictional: false,
  },
  {
    slug: 'skola',
    instance: 'beroun',
    name: 'Ukázková základní škola Beroun',
    kind: 'school',
    description: `Základní škola s kroužky a tábory.${NOTE}`,
    fictional: true,
  },
  {
    slug: 'sk-pokusny',
    instance: 'beroun',
    name: 'SK Pokusný Beroun',
    kind: 'club',
    description: `Fotbal pro děti od šesti let.${NOTE}`,
    fictional: true,
  },
  {
    slug: 'divadlo-zkouska',
    instance: 'beroun',
    name: 'Divadelní spolek Zkouška',
    kind: 'club',
    description: `Amatérské divadlo, zkoušky v úterý a ve čtvrtek.${NOTE}`,
    fictional: true,
  },
  {
    slug: 'turisticky-oddil',
    instance: 'beroun',
    name: 'Turistický oddíl Ukázkový okruh',
    kind: 'club',
    description: `Nedělní výlety po okolí.${NOTE}`,
    fictional: true,
  },
  {
    slug: 'pekarna',
    instance: 'beroun',
    name: 'Pekárna U Smyšleného Rohlíku',
    kind: 'business',
    description: `Chleba, rohlíky a koláče z místní pece.${NOTE}`,
    fictional: true,
  },
  {
    slug: 'kavarna',
    instance: 'beroun',
    name: 'Kavárna Nanečisto',
    kind: 'business',
    description: `Káva, domácí zákusky a deskové hry.${NOTE}`,
    fictional: true,
  },
  {
    slug: 'cyklo',
    instance: 'beroun',
    name: 'Cyklo Ukázka',
    kind: 'business',
    description: `Servis a půjčovna kol.${NOTE}`,
    fictional: true,
  },
  {
    slug: 'kvetinarstvi',
    instance: 'beroun',
    name: 'Květinářství Zástupná Růže',
    kind: 'business',
    description: `Kytice na přání a pokojové rostliny.${NOTE}`,
    fictional: true,
  },
  {
    slug: 'pizzerie',
    instance: 'beroun',
    name: 'Pizzerie Vzorek',
    kind: 'business',
    description: `Pizza z pece na dřevo.${NOTE}`,
    fictional: true,
  },
  {
    slug: 'mu-kralovy-dvur',
    instance: 'kralovy-dvur',
    name: 'Městský úřad Králův Dvůr',
    kind: 'office',
    description: 'Úřad sousedního města. V demu v něm pracují jen smyšlení lidé.',
    fictional: false,
  },
  {
    slug: 'zahradkari-kd',
    instance: 'kralovy-dvur',
    name: 'Zahrádkáři Králův Dvůr Nanečisto',
    kind: 'club',
    description: `Sazenice, výměna semínek a sousedské rady.${NOTE}`,
    fictional: true,
  },
  {
    slug: 'hospoda-kd',
    instance: 'kralovy-dvur',
    name: 'Hospoda U Zástupného Nádraží',
    kind: 'business',
    description: `Pivo, guláš a páteční hudba.${NOTE}`,
    fictional: true,
  },
];

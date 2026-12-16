/**
 * Fictional residents. Names are obviously made up (surnames such as Vzorková or
 * Zástupný), nicknames are playful, nobody resembles a real person from the town.
 * Every person's device key is derived from their slug, so identities are the same
 * after every reset and on every machine. The "private" keys are therefore public:
 * that is fine for fictional people and the x-ray says so.
 */
import { createHash } from 'node:crypto';
import type { Tier } from '@beroun/records';
import { createRng } from './rng.js';

export type InstanceId = 'beroun' | 'kralovy-dvur';
export type AgeGroup = 'under13' | '13to15' | '15to18' | 'adult';

/** Persona ids match the role switcher (apps/web/src/demo/roles.ts). */
export type PersonaId =
  'teenager' | 'parent' | 'senior' | 'tourist' | 'clerk' | 'coach' | 'business';

export interface Membership {
  institution: string;
  role: 'admin' | 'member' | 'readonly';
  title?: string;
}

export interface PersonSpec {
  slug: string;
  instance: InstanceId;
  nickname: string;
  /** Always ends with "(smyšlená postava)". */
  realName: string;
  showRealName: boolean;
  tier: Tier;
  ageGroup: AgeGroup;
  persona?: PersonaId;
  /** Slug of the guardian of a child. */
  guardian?: string;
  street: string;
  memberships: Membership[];
  /** Short line for the profile and for texts. */
  about: string;
}

export const FICTIONAL_MARK = '(smyšlená postava)';

/** Streets of Beroun that are named in the research (docs/pruzkum/verejna-data.md). */
export const STREETS = [
  'Husovo náměstí',
  'Plzeňská',
  'Jungmannova',
  'Wagnerovo náměstí',
  'Bezručova',
  'Zahořanská',
  'Na Parkáně',
  'U Kasáren',
  'Obchodní',
  'Holandská',
  'Karly Machové',
  'Česká',
  'Na Ostrově',
  'tř. Míru',
] as const;

const FIRST_F = [
  'Božena',
  'Květa',
  'Anežka',
  'Ludmila',
  'Markéta',
  'Eliška',
  'Jitka',
  'Radka',
  'Hana',
  'Alena',
  'Daniela',
  'Zuzana',
  'Tereza',
  'Klára',
  'Viktorie',
  'Natálie',
  'Olga',
  'Dagmar',
  'Iva',
  'Vendula',
  'Šárka',
  'Blanka',
  'Dana',
  'Libuše',
  'Milena',
  'Romana',
  'Adéla',
  'Barbora',
  'Kamila',
  'Lenka',
];
const FIRST_M = [
  'Jindřich',
  'Vilém',
  'Přemysl',
  'Bohumil',
  'Zdeněk',
  'Radek',
  'Ondřej',
  'Matěj',
  'Filip',
  'Adam',
  'Prokop',
  'Emil',
  'Rostislav',
  'Miloš',
  'Oldřich',
  'Tadeáš',
  'Lubomír',
  'Albert',
  'Kryštof',
  'Vojtěch',
  'Mojmír',
  'Čeněk',
  'Evžen',
  'Stanislav',
  'Karel',
  'Lukáš',
  'Dalibor',
  'Robert',
  'Šimon',
  'Marek',
];
/** [masculine, feminine]: invented "demonstration" surnames. */
const SURNAMES: [string, string][] = [
  ['Vzorek', 'Vzorková'],
  ['Pokusný', 'Pokusná'],
  ['Příkladný', 'Příkladná'],
  ['Smyšlený', 'Smyšlená'],
  ['Domnělý', 'Domnělá'],
  ['Zástupný', 'Zástupná'],
  ['Modelový', 'Modelová'],
  ['Fiktivní', 'Fiktivní'],
  ['Nepravý', 'Nepravá'],
  ['Vymyšlený', 'Vymyšlená'],
  ['Papírový', 'Papírová'],
  ['Pomyslný', 'Pomyslná'],
  ['Loutkový', 'Loutková'],
  ['Kulisák', 'Kulisáková'],
  ['Zkušební', 'Zkušební'],
  ['Hypotetický', 'Hypotetická'],
  ['Ukázkový', 'Ukázková'],
  ['Demonstrační', 'Demonstrační'],
  ['Ilustrační', 'Ilustrační'],
  ['Testovací', 'Testovací'],
  ['Provizorní', 'Provizorní'],
  ['Neskutečný', 'Neskutečná'],
  ['Nanečisto', 'Nanečisto'],
  ['Maketa', 'Maketová'],
];

const ADJECTIVES = [
  'Ranní',
  'Večerní',
  'Jarní',
  'Letní',
  'Podzimní',
  'Zimní',
  'Nedělní',
  'Sobotní',
  'Domácí',
  'Říční',
  'Lesní',
  'Poslední',
  'První',
  'Mostní',
];
const NOUNS = [
  'ptáče',
  'kolo',
  'kamínek',
  'čtenář',
  'zahrádkář',
  'pekař',
  'běžec',
  'fotograf',
  'houbař',
  'rybář',
  'plavec',
  'písnička',
  'lavička',
  'kapka',
  'mrak',
  'most',
  'brána',
  'vlak',
  'deštník',
  'koloběžka',
];

/** `[persona, gender, tier, age, memberships, about]` rows of Beroun. */
type Row = {
  persona?: PersonaId;
  nick?: string;
  g: 'f' | 'm';
  tier: Tier;
  age: AgeGroup;
  m?: Membership[];
  guardian?: string;
  about: string;
  real?: boolean;
};

const mem = (institution: string, role: Membership['role'], title?: string): Membership => ({
  institution,
  role,
  ...(title ? { title } : {}),
});

const BEROUN_ROWS: Row[] = [
  // Characters for the role switcher
  {
    persona: 'teenager',
    nick: 'Skejťačka Eli',
    g: 'f',
    tier: 'citizen',
    age: '15to18',
    guardian: 'parent',
    about: 'Šestnáct let, skate a focení telefonem.',
  },
  {
    persona: 'parent',
    nick: 'Táta na kole',
    g: 'm',
    tier: 'citizen',
    age: 'adult',
    about: 'Dvě děti, do práce jezdí na kole podél Berounky.',
  },
  {
    persona: 'senior',
    nick: 'Babička s košíkem',
    g: 'f',
    tier: 'citizen',
    age: 'adult',
    about: 'Ve městě bydlí celý život, pozná každou lavičku.',
  },
  {
    persona: 'tourist',
    nick: 'Batůžkář z Prahy',
    g: 'm',
    tier: 'visitor',
    age: 'adult',
    about: 'Přijel na víkend vlakem a hledá, kam na výlet.',
  },
  {
    persona: 'clerk',
    nick: 'Úřednice s kávou',
    g: 'f',
    tier: 'citizen',
    age: 'adult',
    m: [mem('mu-beroun', 'member', 'referentka'), mem('odbor-dopravy', 'admin', 'referentka')],
    about: 'Odpovídá na dotazy k dopravě a závadám.',
    real: true,
  },
  {
    persona: 'coach',
    nick: 'Trenér Píšťalka',
    g: 'm',
    tier: 'citizen',
    age: 'adult',
    m: [mem('sk-pokusny', 'admin', 'trenér')],
    about: 'Trénuje mladší žáky.',
  },
  {
    persona: 'business',
    nick: 'Pekařka od rána',
    g: 'f',
    tier: 'resident',
    age: 'adult',
    m: [mem('pekarna', 'admin', 'majitelka')],
    about: 'Peče od čtyř ráno, ve městě bydlí půl roku.',
  },
  // Town hall
  {
    g: 'm',
    tier: 'citizen',
    age: 'adult',
    m: [
      mem('mu-beroun', 'admin', 'komunikace'),
      mem('odbor-zivotniho-prostredi', 'admin', 'vedoucí odboru'),
    ],
    about: 'Stará se o zeleň a odpady.',
    real: true,
  },
  {
    g: 'f',
    tier: 'citizen',
    age: 'adult',
    m: [mem('odbor-stavebni', 'admin', 'referentka')],
    about: 'Radí se stavebními povoleními.',
    real: true,
  },
  {
    g: 'm',
    tier: 'citizen',
    age: 'adult',
    m: [mem('odbor-skolstvi-kultury-sportu', 'admin', 'referent')],
    about: 'Kultura, školy a sport.',
    real: true,
  },
  {
    g: 'f',
    tier: 'citizen',
    age: 'adult',
    m: [mem('odbor-socialni', 'admin', 'sociální pracovnice')],
    about: 'Pomáhá rodinám a seniorům.',
    real: true,
  },
  {
    g: 'm',
    tier: 'citizen',
    age: 'adult',
    m: [mem('odbor-spravy-majetku', 'admin', 'technik')],
    about: 'Opravy městských budov a laviček.',
    real: true,
  },
  // Library, museum, culture centre, school
  {
    g: 'f',
    tier: 'citizen',
    age: 'adult',
    m: [mem('knihovna', 'admin', 'knihovnice')],
    about: 'Doporučí knížku podle nálady.',
    real: true,
  },
  {
    g: 'm',
    tier: 'citizen',
    age: 'adult',
    m: [mem('knihovna', 'member', 'lektor')],
    about: 'Vede kvízy a dílny pro děti.',
    real: true,
  },
  {
    g: 'f',
    tier: 'citizen',
    age: 'adult',
    m: [mem('muzeum', 'admin', 'lektorka')],
    about: 'Provází po muzeu a geoparku.',
    real: true,
  },
  {
    g: 'm',
    tier: 'citizen',
    age: 'adult',
    m: [mem('mkc', 'admin', 'dramaturg')],
    about: 'Skládá program kina a klubu.',
    real: true,
  },
  {
    g: 'f',
    tier: 'citizen',
    age: 'adult',
    m: [mem('skola', 'admin', 'ředitelka')],
    about: 'Ředitelka ukázkové školy.',
    real: true,
  },
  {
    g: 'm',
    tier: 'citizen',
    age: 'adult',
    m: [mem('skola', 'member', 'učitel')],
    about: 'Učí přírodopis a vodí třídy ven.',
    real: true,
  },
  // Clubs
  {
    g: 'f',
    tier: 'citizen',
    age: 'adult',
    m: [mem('sk-pokusny', 'member', 'vedoucí oddílu')],
    about: 'Vede přípravku.',
  },
  {
    g: 'm',
    tier: 'citizen',
    age: 'adult',
    m: [mem('sk-pokusny', 'member', 'hospodář')],
    about: 'Pere dresy a hlídá míče.',
  },
  {
    g: 'f',
    tier: 'citizen',
    age: 'adult',
    m: [mem('divadlo-zkouska', 'admin', 'režisérka')],
    about: 'Režíruje amatérské divadlo.',
  },
  {
    g: 'm',
    tier: 'citizen',
    age: 'adult',
    m: [mem('divadlo-zkouska', 'member', 'herec')],
    about: 'Hraje, kdykoli ho někdo obsadí.',
  },
  {
    g: 'f',
    tier: 'citizen',
    age: 'adult',
    m: [mem('divadlo-zkouska', 'member', 'kostýmní výtvarnice')],
    about: 'Šije kostýmy z čeho se dá.',
  },
  {
    g: 'm',
    tier: 'citizen',
    age: 'adult',
    m: [mem('turisticky-oddil', 'admin', 'vedoucí')],
    about: 'Vede nedělní výlety.',
  },
  {
    g: 'f',
    tier: 'resident',
    age: 'adult',
    m: [mem('turisticky-oddil', 'member', 'kronikářka')],
    about: 'Zapisuje, kudy se chodilo.',
  },
  // Businesses
  {
    g: 'm',
    tier: 'citizen',
    age: 'adult',
    m: [mem('kavarna', 'admin', 'majitel')],
    about: 'Má kavárnu a zná půl města.',
  },
  {
    g: 'f',
    tier: 'citizen',
    age: 'adult',
    m: [mem('cyklo', 'admin', 'majitelka')],
    about: 'Opravuje kola a radí s trasami.',
  },
  {
    g: 'm',
    tier: 'resident',
    age: 'adult',
    m: [mem('kvetinarstvi', 'admin', 'majitel')],
    about: 'Vázání kytic od rána do večera.',
  },
  {
    g: 'f',
    tier: 'citizen',
    age: 'adult',
    m: [mem('pizzerie', 'admin', 'majitelka')],
    about: 'Pizza z pece na dřevo.',
  },
  {
    g: 'm',
    tier: 'citizen',
    age: 'adult',
    m: [mem('pekarna', 'member', 'prodavač')],
    about: 'Obsluhuje ráno za pultem.',
  },
  // Children and teenagers (with guardians)
  {
    g: 'm',
    tier: 'resident',
    age: 'under13',
    guardian: 'parent',
    about: 'Osm let, sbírá kamínky z řeky.',
  },
  {
    g: 'f',
    tier: 'resident',
    age: 'under13',
    guardian: 'parent',
    about: 'Deset let, miluje koloběžku.',
  },
  {
    g: 'f',
    tier: 'citizen',
    age: 'under13',
    guardian: 'cit-1',
    about: 'Devět let, hraje na flétnu.',
  },
  {
    g: 'm',
    tier: 'citizen',
    age: '13to15',
    guardian: 'cit-2',
    about: 'Čtrnáct let, hraje fotbal.',
  },
  {
    g: 'f',
    tier: 'citizen',
    age: '13to15',
    guardian: 'cit-3',
    about: 'Třináct let, kreslí komiksy.',
  },
  {
    g: 'm',
    tier: 'citizen',
    age: '15to18',
    guardian: 'cit-4',
    about: 'Sedmnáct let, učí se na řidičák.',
  },
  { g: 'f', tier: 'resident', age: '15to18', guardian: 'cit-5', about: 'Patnáct let, běhá.' },
];

/** Ordinary citizens, filled in up to the target count. */
const ORDINARY_ABOUT = [
  'Rád chodí po městě pěšky a fotí.',
  'Zahrádkář, přebytky rajčat rozdává.',
  'Pracuje v Praze, do Berouna jezdí spát.',
  'Důchodce, ráno krmí kachny.',
  'Maminka na mateřské, zná všechna hřiště.',
  'Cyklista, ve čtvrtek jezdí s oddílem.',
  'Student, o víkendu brigáda.',
  'Hudebník, zkouší v garáži.',
  'Fandí hokeji a nedá na něj dopustit.',
  'Sbírá houby a recepty na ně.',
  'Opravuje všechno, co se dá opravit.',
  'Pes ho vodí po všech cestách kolem řeky.',
  'Čte vše, co zrovna leží na lavičce.',
  'Rybář, ví, kde se zrovna kouše.',
  'Fotí hrady a hradby.',
  'Dobrovolník, kde chybí ruka, tam je.',
];

const BEROUN_TARGET = 62;
const BEROUN_ORDINARY_TIERS: Tier[] = [
  'citizen',
  'citizen',
  'citizen',
  'citizen',
  'citizen',
  'citizen',
  'citizen',
  'citizen',
  'citizen',
  'citizen',
  'citizen',
  'citizen',
  'resident',
  'resident',
  'resident',
  'resident',
  'visitor',
  'visitor',
  'visitor',
  'visitor',
  'anonymous',
  'anonymous',
  'anonymous',
  'anonymous',
];

const KD_ROWS: Row[] = [
  {
    g: 'f',
    tier: 'citizen',
    age: 'adult',
    m: [mem('mu-kralovy-dvur', 'admin', 'komunikace')],
    about: 'Má na starosti web a oznámení městečka.',
    real: true,
  },
  {
    g: 'm',
    tier: 'citizen',
    age: 'adult',
    m: [mem('mu-kralovy-dvur', 'member', 'technik')],
    about: 'Řeší závady a opravy.',
    real: true,
  },
  {
    g: 'f',
    tier: 'citizen',
    age: 'adult',
    m: [mem('zahradkari-kd', 'admin', 'předsedkyně')],
    about: 'Radí, co sázet kdy.',
  },
  {
    g: 'm',
    tier: 'citizen',
    age: 'adult',
    m: [mem('zahradkari-kd', 'member', 'pokladník')],
    about: 'Počítá semínka.',
  },
  {
    g: 'm',
    tier: 'citizen',
    age: 'adult',
    m: [mem('hospoda-kd', 'admin', 'hostinský')],
    about: 'Zná půlku městečka podle piva.',
  },
  {
    g: 'f',
    tier: 'resident',
    age: 'adult',
    m: [mem('hospoda-kd', 'member', 'číšnice')],
    about: 'Obsluhuje o víkendech.',
  },
  { g: 'f', tier: 'citizen', age: 'adult', about: 'Dojíždí vlakem do Berouna.' },
  { g: 'm', tier: 'citizen', age: 'adult', about: 'Dělá kola a závodí na nich.' },
  { g: 'f', tier: 'citizen', age: 'adult', about: 'Učitelka v důchodu, píše kroniku.' },
  { g: 'm', tier: 'citizen', age: 'adult', about: 'Vozí děti na kroužky vlakem.' },
  { g: 'f', tier: 'citizen', age: 'adult', about: 'Pěstuje květiny a prodává sazenice.' },
  { g: 'm', tier: 'citizen', age: 'adult', about: 'Pomáhá sousedům s opravami.' },
  {
    g: 'f',
    tier: 'citizen',
    age: '15to18',
    guardian: 'kd-7',
    about: 'Gymnazistka, jezdí do školy do Berouna.',
  },
  { g: 'm', tier: 'resident', age: 'adult', about: 'Přistěhoval se před rokem.' },
  { g: 'f', tier: 'visitor', age: 'adult', about: 'Bydlí v Praze, o víkendech tu má chatu.' },
  { g: 'm', tier: 'anonymous', age: 'adult', about: 'Zatím jen kouká.' },
  { g: 'f', tier: 'anonymous', age: 'adult', about: 'Teprve zkouší, co to umí.' },
  { g: 'm', tier: 'citizen', age: 'adult', about: 'Hlídá nádraží, aby nikdo nezmeškal vlak.' },
];

/** Deterministic secret of a person: public, because the people are made up. */
export function personSeed(slug: string): string {
  return createHash('sha256').update(`beroun-demo/fictional-person/${slug}`).digest('base64url');
}

export function buildPeople(): PersonSpec[] {
  const rng = createRng(20261216);
  const nicknames = new Set<string>(
    [...BEROUN_ROWS, ...KD_ROWS].map((row) => row.nick).filter((n): n is string => !!n),
  );
  const freshNickname = () => {
    for (let i = 0; i < 1000; i++) {
      const nick = `${rng.pick(ADJECTIVES)} ${rng.pick(NOUNS)}`;
      if (!nicknames.has(nick)) {
        nicknames.add(nick);
        return nick;
      }
    }
    throw new Error('Došly přezdívky.');
  };

  const rows: { instance: InstanceId; row: Row }[] = [];
  for (const row of BEROUN_ROWS) rows.push({ instance: 'beroun', row });
  let ordinary = 0;
  while (rows.length < BEROUN_TARGET) {
    rows.push({
      instance: 'beroun',
      row: {
        g: rng.chance(0.5) ? 'f' : 'm',
        tier: BEROUN_ORDINARY_TIERS[ordinary % BEROUN_ORDINARY_TIERS.length] as Tier,
        age: 'adult',
        about: ORDINARY_ABOUT[ordinary % ORDINARY_ABOUT.length] as string,
      },
    });
    ordinary++;
  }
  for (const row of KD_ROWS) rows.push({ instance: 'kralovy-dvur', row });

  const firstF = rng.shuffle(FIRST_F);
  const firstM = rng.shuffle(FIRST_M);
  const surnames = rng.shuffle(SURNAMES);
  const used = new Set<string>();
  const counters = { beroun: 0, 'kralovy-dvur': 0, citizen: 0 };
  let nameIndex = 0;

  // Slug of the n-th plain Beroun citizen, used for guardians: cit-1 .. cit-5
  const people: PersonSpec[] = [];
  let citizenOrdinal = 0;
  for (const { instance, row } of rows) {
    counters[instance]++;
    let slug: string;
    if (row.persona) slug = row.persona;
    else if (instance === 'kralovy-dvur') slug = `kd-${counters[instance]}`;
    else if (row.m?.length) slug = `b-${counters.beroun}`;
    else if (row.age === 'adult' && row.tier === 'citizen' && !row.guardian) {
      citizenOrdinal++;
      slug = `cit-${citizenOrdinal}`;
    } else slug = `b-${counters.beroun}`;

    let first: string;
    let surname: string;
    let tries = 0;
    do {
      const stem = surnames[(nameIndex + tries) % surnames.length] as [string, string];
      first = (row.g === 'f' ? firstF : firstM)[(nameIndex + tries * 3) % FIRST_F.length] as string;
      surname = row.g === 'f' ? stem[1] : stem[0];
      tries++;
    } while (used.has(`${first} ${surname}`) && tries < 200);
    nameIndex++;
    used.add(`${first} ${surname}`);

    people.push({
      slug,
      instance,
      nickname: row.nick ?? freshNickname(),
      realName: `${first} ${surname} ${FICTIONAL_MARK}`,
      showRealName: !!row.real,
      tier: row.tier,
      ageGroup: row.age,
      persona: row.persona,
      guardian: row.guardian,
      street:
        instance === 'beroun'
          ? (STREETS[counters.beroun % STREETS.length] as string)
          : 'Králův Dvůr',
      memberships: row.m ?? [],
      about: row.about,
    });
  }
  const slugs = new Set(people.map((p) => p.slug));
  if (slugs.size !== people.length) throw new Error('Duplicitní slug smyšleného obyvatele.');
  for (const person of people) {
    if (person.guardian && !slugs.has(person.guardian)) {
      throw new Error(`Zákonný zástupce ${person.guardian} neexistuje.`);
    }
  }
  return people;
}

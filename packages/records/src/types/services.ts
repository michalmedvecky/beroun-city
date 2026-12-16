/**
 * Services: offers and exchanges, messages and the town hall, voting, community.
 */
import {
  datetime,
  did,
  hashRef,
  isCoarseArea,
  media,
  point,
  signedCode,
  source,
  text,
  timeRange,
} from '../common.js';
import { DAY, defineRecordType } from '../define.js';
import { TIERS } from '../ids.js';
import { s } from '../schema.js';
import { EX } from './examples.js';
import { AGENT, INSTANCE, INSTITUTION, PERSON } from './identity.js';

const YEAR = 365 * DAY;
const PRIVATE_FIRST = ['private', 'encrypted'] as const;

function plusDays(iso: string, days: number): Date {
  return new Date(Date.parse(iso) + days * DAY * 1000);
}

// ---------------------------------------------------------------- neighbours

export const offer = defineRecordType({
  type: 'city.beroun.market.offer',
  title: 'nabídka',
  description:
    'Jeden typ pro půjčím, daruju, prodám, hledám, spolujízdu, parkování i nabíjení. Veřejně jen hrubý čtverec asi 300 × 300 m (toCoarseArea). Přesné místo jen když ho autor sdílí všem.',
  usedBy: ['06', '14'],
  body: s.object({
    kind: s.string({
      maxLength: 40,
      knownValues: ['lend', 'give', 'sell', 'want', 'ride', 'parking', 'charging'],
    }),
    title: text(120, 1),
    text: s.optional(text(2000)),
    media: s.optional(s.array(media, { maxLength: 6 })),
    area: point,
    exactLocationSharing: s.enum(['everyone', 'friends', 'onRequest']),
    exactLocation: s.optional(point),
    windows: s.optional(s.array(timeRange, { maxLength: 50 })),
    conditions: s.optional(text(1000)),
    price: s.optional(text(100)),
    friendsOnly: s.optional(s.boolean({ description: 'filtr pro čtenáře, ne soukromí' })),
    // Rules of a shared charger. Without it, charging is the friendly kind (no automation).
    charger: s.optional(
      s.object({
        who: s.enum(['everyone', 'friends']),
        pricePerKwh: s.integer({ minimum: 0, maximum: 100_000, description: 'haléře za kWh' }),
      }),
    ),
    series: s.optional(hashRef('první nabídka řady; prodloužení je nová nabídka se stejnou řadou')),
  }),
  visibility: ['public'],
  writers: [PERSON('visitor'), INSTITUTION],
  expiry: { default: 30 * DAY, max: 30 * DAY },
  geoField: 'area',
  rateLimit: { count: 20, perSeconds: DAY },
  check: ({ body }) => {
    const issues = [];
    if (!isCoarseArea(body.area)) {
      issues.push({
        path: 'body.area',
        message: 'veřejně jen hrubý čtverec, použij toCoarseArea()',
      });
    }
    if (body.exactLocation && body.exactLocationSharing !== 'everyone') {
      issues.push({
        path: 'body.exactLocation',
        message: 'přesné místo patří do veřejné nabídky jen při sdílení všem',
      });
    }
    return issues;
  },
  example: {
    kind: 'lend',
    title: 'Půjčím vrtačku',
    area: EX.squareCoarse,
    exactLocationSharing: 'onRequest',
    conditions: 'Vrátit do neděle.',
  },
});

export const exchange = defineRecordType({
  type: 'city.beroun.market.exchange',
  title: 'výměna',
  description:
    'Potvrzení, že domluva proběhla. Píšou ho oba. S kým a co kdo vyměnil, je neveřejné, veřejný je jen počet výměn.',
  usedBy: ['06'],
  body: s.object({
    offer: hashRef(),
    counterpart: did(),
    thanks: s.optional(s.boolean({ description: 'poděkování protistraně' })),
  }),
  visibility: PRIVATE_FIRST,
  writers: [PERSON('visitor'), INSTITUTION],
  expiry: { default: YEAR, max: YEAR },
  subjectField: 'offer',
  example: { offer: EX.hash, counterpart: EX.identity2 },
});

export const permit = defineRecordType({
  type: 'city.beroun.market.permit',
  title: 'povolenka',
  description:
    'Podepsané právo použít zařízení (nabíječku, parkovací místo) v daném čase. Vydává majitel nabídky.',
  usedBy: ['06'],
  body: s.object({
    offer: hashRef(),
    holder: did(),
    window: timeRange,
    rules: s.optional(text(1000)),
  }),
  visibility: PRIVATE_FIRST,
  writers: [PERSON('visitor'), INSTITUTION],
  expiry: { default: (body) => plusDays(body.window.to, 1), max: 400 * DAY },
  subjectField: 'offer',
  example: { offer: EX.hash, holder: EX.identity2, window: { from: EX.soon, to: EX.soonEnd } },
});

export const reservation = defineRecordType({
  type: 'city.beroun.market.reservation',
  title: 'rezervace',
  description:
    'Žádost o termín u nabídky, například u sdílené nabíječky. Majitel odpoví povolenkou.',
  usedBy: ['06'],
  body: s.object({
    offer: hashRef(),
    window: timeRange,
    note: s.optional(text(500)),
  }),
  visibility: PRIVATE_FIRST,
  writers: [PERSON('visitor')],
  expiry: { default: (body) => plusDays(body.window.to, 1), max: 400 * DAY },
  subjectField: 'offer',
  example: { offer: EX.hash, window: { from: EX.soon, to: EX.soonEnd } },
});

// ---------------------------------------------------------------- messages and town hall

export const messageEnvelope = defineRecordType({
  type: 'city.beroun.message.envelope',
  title: 'obálka zprávy',
  description:
    'Jedna soukromá zpráva v konverzaci. Obsah nese payload: šifrovaný (encoding mls, viditelnost encrypted), nebo v demu nešifrovaný (encoding plain, viditelnost private). Zprávy mizí po 30 dnech.',
  usedBy: ['07', '12'],
  body: s.object({
    conversation: s.string({ minLength: 1, maxLength: 128 }),
    encoding: s.enum(['mls', 'plain']),
    payload: s.string({ maxLength: 64_000 }),
    attachments: s.optional(s.array(media, { maxLength: 6 })),
  }),
  visibility: PRIVATE_FIRST,
  writers: [PERSON('visitor'), INSTITUTION, AGENT('assistant')],
  expiry: { default: 30 * DAY, max: 30 * DAY },
  rateLimit: { count: 2000, perSeconds: DAY },
  subjectField: 'conversation',
  check: ({ body, visibility }) => {
    const expected = body.encoding === 'mls' ? 'encrypted' : 'private';
    return visibility === expected
      ? []
      : [
          {
            path: 'visibility',
            message:
              body.encoding === 'mls'
                ? 'šifrovaná zpráva má viditelnost encrypted'
                : 'nešifrovaná zpráva nesmí tvrdit, že je šifrovaná, použij private',
          },
        ];
  },
  example: { conversation: 'c-7f3a', encoding: 'plain', payload: 'Ahoj, vrtačka je volná.' },
});

export const caseRecord = defineRecordType({
  type: 'city.beroun.office.case',
  title: 'případ',
  description:
    'Soukromá konverzace s institucí se stavem otevřeno a uzavřeno. Zprávy v ní jsou obálky zpráv. Uzavřený případ zmizí za 30 dní.',
  usedBy: ['07'],
  body: s.object({
    institution: did(),
    topic: text(200, 1),
    status: s.enum(['open', 'closed']),
    case: s.optional(hashRef('první záznam případu, u změn stavu')),
    assignee: s.optional(did()),
  }),
  visibility: PRIVATE_FIRST,
  writers: [PERSON('visitor'), INSTITUTION],
  expiry: {
    default: (body, createdAt) =>
      new Date(createdAt.getTime() + (body.status === 'closed' ? 30 : 365) * DAY * 1000),
    max: 400 * DAY,
  },
  subjectField: 'case',
  example: { institution: EX.institution, topic: 'Stavební povolení na pergolu', status: 'open' },
});

export const question = defineRecordType({
  type: 'city.beroun.office.question',
  title: 'veřejný dotaz',
  description: 'Otázka na instituci s veřejnou odpovědí. Výchozí cesta, jak oslovit úřad.',
  usedBy: ['07', '12', '13'],
  body: s.object({
    institution: did(),
    title: text(200, 1),
    text: text(3000),
    topic: s.optional(s.string({ maxLength: 60 })),
  }),
  visibility: ['public'],
  writers: [PERSON('visitor')],
  expiry: { default: YEAR, max: YEAR },
  subjectField: 'institution',
  rateLimit: { count: 20, perSeconds: DAY },
  example: { institution: EX.institution, title: 'Kdy opraví lávku?', text: 'Je zavřená od září.' },
});

export const answer = defineRecordType({
  type: 'city.beroun.office.answer',
  title: 'odpověď',
  description: 'Veřejná odpověď instituce na dotaz, návrh nebo závadu.',
  usedBy: ['07', '09'],
  body: s.object({
    subject: hashRef(),
    text: text(5000, 1),
    kind: s.optional(s.string({ knownValues: ['answer', 'forwarded', 'note'] })),
  }),
  visibility: ['public'],
  writers: [INSTITUTION],
  expiry: { default: YEAR, max: YEAR },
  subjectField: 'subject',
  example: { subject: EX.hash, text: 'Oprava začne v březnu.' },
});

// ---------------------------------------------------------------- voting

export const poll = defineRecordType({
  type: 'city.beroun.vote.poll',
  title: 'vyhlášení hlasování',
  description:
    'Instituce zahajuje hlasování: otázka, možnosti, kdo smí hlasovat, od kdy do kdy, kdy výsledky a do kdy odpoví.',
  usedBy: ['09', '14'],
  body: s.object({
    title: text(200, 1),
    question: text(1000, 1),
    kind: s.optional(
      s.string({ knownValues: ['weekly', 'budget', 'youthBudget', 'regional', 'other'] }),
    ),
    options: s.array(
      s.object({
        id: s.string({ minLength: 1, maxLength: 40 }),
        label: text(200, 1),
        amount: s.optional(s.integer({ minimum: 0, description: 'částka v Kč u rozpočtu' })),
      }),
      { minLength: 2, maxLength: 50 },
    ),
    mode: s.enum(['single', 'multiple', 'points']),
    points: s.optional(s.integer({ minimum: 1, maximum: 1000 })),
    eligibility: s.object({
      minTier: s.enum(TIERS),
      instances: s.array(s.string({ maxLength: 64 }), { minLength: 1, maxLength: 20 }),
      ageGroups: s.optional(s.array(s.string({ maxLength: 20 }), { maxLength: 10 })),
    }),
    opensAt: datetime(),
    closesAt: datetime(),
    resultsAt: s.optional(datetime()),
    respondBy: s.optional(datetime('do kdy instituce připojí „co s tím uděláme“')),
  }),
  visibility: ['public'],
  writers: [INSTITUTION, INSTANCE],
  expiry: { default: (body) => plusDays(body.closesAt, 365), max: null },
  example: {
    title: 'Otázka týdne',
    question: 'Má mít Husovo náměstí víc laviček?',
    kind: 'weekly',
    options: [
      { id: 'yes', label: 'Ano' },
      { id: 'no', label: 'Ne' },
    ],
    mode: 'single',
    eligibility: { minTier: 'resident', instances: ['beroun'] },
    opensAt: EX.soon,
    closesAt: EX.later,
  },
});

export const ballotIssuance = defineRecordType({
  type: 'city.beroun.vote.ballotIssuance',
  title: 'vydání lístku',
  description:
    'Vydavatel zapíše, že si identita vyzvedla lístek k hlasování. Účast je veřejná, volba ne.',
  usedBy: ['09'],
  body: s.object({
    poll: hashRef(),
    voter: did(),
  }),
  visibility: ['public'],
  writers: [AGENT('issuer')],
  expiry: { default: 2 * YEAR, max: null },
  subjectField: 'poll',
  example: { poll: EX.hash, voter: EX.identity },
});

export const vote = defineRecordType({
  type: 'city.beroun.vote.vote',
  title: 'hlas',
  description:
    'Odevzdaný hlas bez vazby na člověka. Podepisuje ho jednorázový klíč (autor je ten klíč sám), lístek dokazuje oprávnění. Jak lístek ověřit, doplňuje balík 09.',
  usedBy: ['09'],
  body: s.object({
    poll: hashRef(),
    choices: s.array(
      s.object({
        option: s.string({ minLength: 1, maxLength: 40 }),
        points: s.optional(s.integer({ minimum: 0, maximum: 1000 })),
      }),
      { minLength: 1, maxLength: 50 },
    ),
    ballot: s.string({ minLength: 1, maxLength: 4000, description: 'lístek nebo důkaz oprávnění' }),
  }),
  visibility: ['public'],
  writers: [{ kind: 'selfKey' }],
  expiry: { default: 2 * YEAR, max: null },
  subjectField: 'poll',
  example: { poll: EX.hash, choices: [{ option: 'yes' }], ballot: 'lístek-7f3a' },
});

export const proposal = defineRecordType({
  type: 'city.beroun.vote.proposal',
  title: 'návrh občanů',
  description: 'Návrh ověřeného člověka, který ostatní veřejně podporují podpisem.',
  usedBy: ['09'],
  body: s.object({
    title: text(200, 1),
    text: text(5000, 1),
    media: s.optional(s.array(media, { maxLength: 6 })),
  }),
  visibility: ['public'],
  writers: [PERSON('visitor')],
  expiry: { default: YEAR, max: YEAR },
  rateLimit: { count: 5, perSeconds: DAY },
  example: { title: 'Pítko na Městské hoře', text: 'V létě tam chybí voda.' },
});

export const proposalSignature = defineRecordType({
  type: 'city.beroun.vote.proposalSignature',
  title: 'podpis návrhu',
  description: 'Veřejná podpora návrhu občanů.',
  usedBy: ['09'],
  body: s.object({
    proposal: hashRef(),
  }),
  visibility: ['public'],
  writers: [PERSON('visitor')],
  expiry: { default: YEAR, max: YEAR },
  subjectField: 'proposal',
  example: { proposal: EX.hash },
});

export const commitment = defineRecordType({
  type: 'city.beroun.vote.commitment',
  title: 'závazek „co s tím uděláme“',
  description:
    'Instituce připojí k hlasování nebo návrhu, co s výsledkem udělá a do kdy. Chybějící závazek po termínu je veřejný dluh.',
  usedBy: ['09'],
  body: s.object({
    subject: hashRef(),
    text: text(3000, 1),
    status: s.enum(['planned', 'inProgress', 'done', 'declined']),
    dueAt: s.optional(datetime()),
  }),
  visibility: ['public'],
  writers: [INSTITUTION],
  expiry: { default: 2 * YEAR, max: null },
  subjectField: 'subject',
  example: {
    subject: EX.hash,
    text: 'Lavičky přibudou do května.',
    status: 'planned',
    dueAt: EX.later,
  },
});

// ---------------------------------------------------------------- community

export const event = defineRecordType({
  type: 'city.beroun.community.event',
  title: 'akce',
  description: 'Akce v kalendáři. Zmizí den po konání.',
  usedBy: ['10', '04', '13', '11'],
  body: s.object({
    title: text(200, 1),
    text: s.optional(text(5000)),
    startsAt: datetime(),
    endsAt: s.optional(datetime()),
    place: s.optional(s.object({ name: text(200, 1), location: s.optional(point) })),
    audience: s.optional(s.array(s.string({ maxLength: 40 }), { maxLength: 10 })),
    media: s.optional(s.array(media, { maxLength: 6 })),
    source: s.optional(source),
  }),
  visibility: ['public', 'private'],
  writers: [PERSON('visitor'), INSTITUTION, AGENT('connector')],
  expiry: { default: (body) => plusDays(body.endsAt ?? body.startsAt, 1), max: 800 * DAY },
  rateLimit: { count: 50, perSeconds: DAY },
  example: {
    title: 'Vánoční trhy',
    startsAt: EX.soon,
    endsAt: EX.soonEnd,
    place: { name: 'Husovo náměstí' },
  },
});

export const attendance = defineRecordType({
  type: 'city.beroun.community.attendance',
  title: 'účast',
  description:
    '„Jdu taky“ u akce, nebo docházka na tréninku (participant: koho se týká, trenér nebo rodič píše za dítě).',
  usedBy: ['10'],
  body: s.object({
    event: hashRef(),
    status: s.string({
      maxLength: 20,
      knownValues: ['going', 'notGoing', 'present', 'absent', 'excused'],
    }),
    participant: s.optional(did()),
  }),
  visibility: ['public', 'private'],
  writers: [PERSON('visitor'), INSTITUTION],
  expiry: { default: YEAR, max: YEAR },
  subjectField: 'event',
  example: { event: EX.hash, status: 'going' },
});

export const club = defineRecordType({
  type: 'city.beroun.community.club',
  title: 'spolek',
  description:
    'Prostor spolku: popis, nábor, role. Spolek sám je instituce, tenhle záznam je jeho veřejná stránka.',
  usedBy: ['10'],
  body: s.object({
    institution: did(),
    description: text(5000),
    recruiting: s.boolean(),
    roles: s.optional(s.array(text(60, 1), { maxLength: 20 })),
    media: s.optional(s.array(media, { maxLength: 6 })),
  }),
  visibility: ['public'],
  writers: [INSTITUTION],
  expiry: { default: YEAR, max: null },
  subjectField: 'institution',
  example: {
    institution: EX.institution,
    description: 'Fotbal pro děti od šesti let.',
    recruiting: true,
  },
});

export const enrollment = defineRecordType({
  type: 'city.beroun.community.enrollment',
  title: 'přihláška',
  description:
    'Žádost o členství ve spolku („chci se přidat“) nebo přihláška dítěte do oddílu, kroužku či na tábor. Píše rodič (přihlásit, odhlásit, zaplatit naoko) a spolek (přijmout, zamítnout). Stav určuje poslední záznam spolku a poslední záznam žadatele. Vidí ji jen žadatel, rodič a spolek.',
  usedBy: ['10'],
  body: s.object({
    institution: did('spolek'),
    applicant: did('kdo žádá: dospělý sám, nebo rodič dítěte'),
    course: s.optional(hashRef('kroužek nebo tábor (akce); bez něj jde o oddíl jako celek')),
    child: s.optional(did('dítě; bez něj se hlásí sám autor')),
    status: s.enum(['applied', 'withdrawn', 'accepted', 'rejected']),
    paid: s.optional(s.boolean({ description: 'platba je v demu naoko' })),
    note: s.optional(text(500)),
  }),
  visibility: ['private'],
  writers: [PERSON('visitor'), INSTITUTION],
  expiry: { default: YEAR, max: YEAR },
  subjectField: 'institution',
  rateLimit: { count: 40, perSeconds: DAY },
  example: {
    institution: EX.institution,
    applicant: EX.identity,
    status: 'applied',
    child: EX.identity2,
  },
});

export const volunteerShift = defineRecordType({
  type: 'city.beroun.community.volunteerShift',
  title: 'nabídka dobrovolnické práce',
  description:
    'Berounské hodiny: instituce nebo spolek nabízí práci (co, kdy, kolik hodin). Zájemce se hlásí záznamem účasti. Hodiny se počítají až po potvrzení pořadatelem.',
  usedBy: ['10'],
  body: s.object({
    title: text(200, 1),
    text: s.optional(text(2000)),
    startsAt: datetime(),
    hours: s.integer({ minimum: 1, maximum: 24 }),
    place: s.optional(text(200)),
  }),
  visibility: ['public'],
  writers: [INSTITUTION],
  expiry: { default: (body) => plusDays(body.startsAt, 30), max: 400 * DAY },
  rateLimit: { count: 30, perSeconds: DAY },
  example: { title: 'Úklid břehu Berounky', startsAt: EX.soon, hours: 3 },
});

export const hoursConfirmation = defineRecordType({
  type: 'city.beroun.community.hoursConfirmation',
  title: 'potvrzení hodin',
  description:
    'Pořadatel potvrdí, že dobrovolník odpracoval hodiny. Teprve tohle potvrzení je kredit na účtu. Vidí ho dobrovolník a instituce.',
  usedBy: ['10'],
  body: s.object({
    shift: hashRef('nabídka práce'),
    volunteer: did(),
    hours: s.integer({ minimum: 1, maximum: 24 }),
  }),
  visibility: ['private'],
  writers: [INSTITUTION],
  expiry: { default: null, max: null },
  subjectField: 'shift',
  rateLimit: { count: 200, perSeconds: DAY },
  example: { shift: EX.hash, volunteer: EX.identity, hours: 3 },
});

export const rewardRedemption = defineRecordType({
  type: 'city.beroun.community.rewardRedemption',
  title: 'výměna kreditu',
  description:
    'Člověk vymění hodiny za odměnu od města (vstup na bazén, do muzea). Vznikne karta s kódem. Odměna je v demu naoko.',
  usedBy: ['10'],
  body: s.object({
    reward: s.string({ minLength: 1, maxLength: 40 }),
    hours: s.integer({ minimum: 1, maximum: 100 }),
    cardCode: s.string({ minLength: 4, maxLength: 40 }),
  }),
  visibility: ['private'],
  writers: [PERSON('visitor')],
  expiry: { default: null, max: null },
  rateLimit: { count: 30, perSeconds: DAY },
  example: { reward: 'bazen', hours: 5, cardCode: 'BH-4F7K-92QD' },
});

export const challenge = defineRecordType({
  type: 'city.beroun.community.challenge',
  title: 'výzva',
  description: 'Úkol ve skutečném světě, za který se dostávají odznaky.',
  usedBy: ['10'],
  body: s.object({
    title: text(200, 1),
    text: text(3000),
    badges: s.array(
      s.object({ id: s.string({ minLength: 1, maxLength: 40 }), title: text(100, 1) }),
      {
        minLength: 1,
        maxLength: 50,
      },
    ),
    startsAt: s.optional(datetime()),
    endsAt: s.optional(datetime()),
  }),
  visibility: ['public'],
  writers: [INSTITUTION, INSTANCE],
  expiry: { default: YEAR, max: null },
  example: {
    title: 'Berounské vyhlídky',
    text: 'Najdi pět vyhlídek nad městem.',
    badges: [{ id: 'hora', title: 'Městská hora' }],
  },
});

export const badge = defineRecordType({
  type: 'city.beroun.community.badge',
  title: 'odznak',
  description:
    'Odznak, který si člověk zapsal skenem podepsaného kódu pořadatele nebo místa. Kód je v záznamu jako důkaz. Anonymní identita odznaky sbírá a po ověření jí zůstanou.',
  usedBy: ['10'],
  body: s.object({
    issuer: did('pořadatel nebo místo, které kód podepsalo'),
    badge: s.string({ minLength: 1, maxLength: 40 }),
    challenge: s.optional(hashRef()),
    code: signedCode,
    public: s.optional(s.boolean({ description: 'zobrazit ve sbírce na profilu' })),
  }),
  visibility: ['public', 'private'],
  writers: [PERSON('anonymous')],
  expiry: { default: null, max: null },
  subjectField: 'challenge',
  rateLimit: { count: 100, perSeconds: DAY },
  example: { issuer: EX.institution, badge: 'hora', challenge: EX.hash, code: EX.code },
});

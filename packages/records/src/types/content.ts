/**
 * Content of people and the city: posts, stories, reactions, recipe, moderation,
 * retraction, imported content, places, alerts, defects, demo note.
 */
import { datetime, did, hashRef, media, point, source, text } from '../common.js';
import { DAY, HOUR, defineRecordType } from '../define.js';
import { s } from '../schema.js';
import { EX } from './examples.js';
import { AGENT, INSTANCE, INSTITUTION, INSTITUTION_ADMIN, PERSON } from './identity.js';

const YEAR = 365 * DAY;

export const post = defineRecordType({
  type: 'city.beroun.feed.post',
  title: 'příspěvek',
  description:
    'Příspěvek do Dění: text, fotky nebo krátké video. „Jen pro kámoše“ je u dospělých jen filtr, ne soukromí. Příspěvky dětí jsou šifrované.',
  usedBy: ['05', '13', '14'],
  body: s.object({
    text: text(3000),
    media: s.optional(s.array(media, { maxLength: 10 })),
    tags: s.optional(s.array(text(50, 1), { maxLength: 10 })),
    friendsOnly: s.optional(s.boolean({ description: 'filtr pro čtenáře, ne soukromí' })),
    context: s.optional(
      s.string({ maxLength: 200, description: 'kam patří: instituce, spolek, akce' }),
    ),
    origin: s.optional(source),
    lang: s.optional(s.string({ format: 'language' })),
  }),
  visibility: ['public', 'encrypted'],
  writers: [PERSON('visitor'), INSTITUTION, AGENT('connector')],
  expiry: { default: 90 * DAY, max: YEAR },
  rateLimit: { count: 50, perSeconds: DAY },
  example: { text: 'Na Plzeňce kvete první sakura.', tags: ['jaro'] },
});

export const story = defineRecordType({
  type: 'city.beroun.feed.story',
  title: 'příběh',
  description: 'Příspěvek na celou obrazovku. Zmizí nejpozději za 24 hodin.',
  usedBy: ['05'],
  body: s.object({
    text: s.optional(text(500)),
    media: s.optional(media),
    background: s.optional(s.string({ knownValues: ['accent', 'river', 'forest', 'sun'] })),
  }),
  visibility: ['public', 'encrypted'],
  writers: [PERSON('visitor'), INSTITUTION],
  expiry: { default: 24 * HOUR, max: 24 * HOUR, cityArchive: false },
  rateLimit: { count: 30, perSeconds: DAY },
  check: ({ body }) =>
    body.text || body.media ? [] : [{ path: 'body', message: 'příběh potřebuje text nebo fotku' }],
  example: { text: 'Dneska u Berounky', background: 'river' },
});

export const reaction = defineRecordType({
  type: 'city.beroun.feed.reaction',
  title: 'reakce',
  description:
    'Reakce na jiný záznam: líbí se, díky, „taky mi to vadí“ u závady. Odkazuje na otisk záznamu.',
  usedBy: ['05', '06', '08'],
  body: s.object({
    subject: hashRef('na co se reaguje'),
    value: s.string({ maxLength: 40, knownValues: ['like', 'heart', 'thanks', 'metoo'] }),
  }),
  visibility: ['public'],
  writers: [PERSON('visitor'), INSTITUTION],
  expiry: { default: YEAR, max: YEAR },
  subjectField: 'subject',
  rateLimit: { count: 500, perSeconds: DAY },
  example: { subject: EX.hash, value: 'like' },
});

export const recipe = defineRecordType({
  type: 'city.beroun.feed.recipe',
  title: 'recept',
  description:
    'Veřejný předpis, ze kterých zdrojů a v jakém pořadí se skládá feed. U dítěte ho podepisuje a zamyká rodič (forIdentity).',
  usedBy: ['05', '03'],
  body: s.object({
    sources: s.array(
      s.string({
        maxLength: 60,
        knownValues: [
          'city',
          'cityOrgs',
          'clubs',
          'businesses',
          'friends',
          'friendsOfFriends',
          'imported',
          'tourists',
        ],
      }),
      { maxLength: 20 },
    ),
    order: s.enum(['newest', 'endingSoon']),
    forIdentity: s.optional(did('dítě, pro které rodič recept nastavuje')),
    locked: s.optional(s.boolean()),
  }),
  visibility: ['public'],
  writers: [PERSON('anonymous')],
  expiry: { default: YEAR, max: YEAR },
  subjectField: 'forIdentity',
  rateLimit: { count: 200, perSeconds: DAY },
  example: { sources: ['city', 'clubs', 'friends'], order: 'newest' },
});

export const label = defineRecordType({
  type: 'city.beroun.moderation.label',
  title: 'štítek',
  description:
    'Veřejné označení záznamu moderátorem. Záznam nemění. Co se štítkem udělat, rozhoduje aplikace čtenáře. Štítek s „negates“ ruší starší štítek.',
  usedBy: ['12', '05'],
  body: s.object({
    subject: hashRef(),
    value: s.string({
      maxLength: 40,
      knownValues: ['ok', 'hide', 'political', 'notForKids', 'insult', 'threat', 'nudity', 'spam'],
    }),
    reason: s.optional(text(500)),
    negates: s.optional(hashRef('štítek, který tento ruší')),
    model: s.optional(s.string({ maxLength: 100, description: 'verze modelu AI moderátora' })),
  }),
  visibility: ['public'],
  writers: [AGENT('moderator'), INSTITUTION],
  expiry: { default: YEAR, max: YEAR },
  subjectField: 'subject',
  example: { subject: EX.hash, value: 'insult', reason: 'Osobní urážka.', model: 'demo-1' },
});

export const appeal = defineRecordType({
  type: 'city.beroun.moderation.appeal',
  title: 'odvolání',
  description: 'Autor žádá, aby štítek posoudil člověk s rolí moderátora.',
  usedBy: ['05', '12'],
  body: s.object({
    label: hashRef('štítek, proti kterému se autor odvolává'),
    text: text(1000),
  }),
  visibility: ['public'],
  writers: [PERSON('visitor'), INSTITUTION],
  expiry: { default: YEAR, max: YEAR },
  subjectField: 'label',
  rateLimit: { count: 20, perSeconds: DAY },
  example: { label: EX.hash2, text: 'To nebyla urážka, ale citát z kroniky.' },
});

export const takedown = defineRecordType({
  type: 'city.beroun.moderation.takedown',
  title: 'stažení',
  description:
    'Stažení nelegálního obsahu, podepsané rolí města, s veřejným důvodem. Server stažený záznam přestane vydávat a smaže jeho tělo i soubory.',
  usedBy: ['05', '12'],
  body: s.object({
    subject: hashRef(),
    reason: text(1000, 1),
  }),
  visibility: ['public'],
  writers: [INSTANCE, INSTITUTION_ADMIN],
  expiry: { default: null, max: null },
  subjectField: 'subject',
  example: { subject: EX.hash, reason: 'Obsah porušuje zákon. Rozhodnutí odboru ze dne 1. 12.' },
});

export const retraction = defineRecordType({
  type: 'city.beroun.record.retraction',
  title: 'smazání autorem',
  description:
    'Autor vyvolá expiraci vlastního záznamu hned („smazat vlastní příspěvek“). Záznam se přestane zobrazovat a po lhůtě se smaže jako po každé expiraci.',
  usedBy: ['05', '06'],
  body: s.object({
    subject: hashRef(),
  }),
  visibility: ['public'],
  writers: [PERSON('anonymous'), INSTITUTION, INSTANCE, AGENT('connector'), AGENT('moderator')],
  expiry: { default: YEAR, max: YEAR },
  subjectField: 'subject',
  example: { subject: EX.hash },
});

export const imported = defineRecordType({
  type: 'city.beroun.content.imported',
  title: 'převzatý obsah',
  description:
    'Položka převzatá z webu města nebo z otevřených dat: aktualita, stránka, položka úřední desky. Vždy se zdrojem a odkazem. U úřední desky jen název a odkaz.',
  usedBy: ['04', '12', '13'],
  body: s.object({
    kind: s.string({
      maxLength: 40,
      knownValues: [
        'news',
        'page',
        'lifeSituation',
        'form',
        'contact',
        'board',
        'resolution',
        'openData',
      ],
    }),
    title: text(300, 1),
    url: s.string({ format: 'uri', maxLength: 2000 }),
    source,
    summary: s.optional(text(1000)),
    text: s.optional(text(50_000)),
    publishedAt: s.optional(datetime()),
    lang: s.optional(s.string({ format: 'language' })),
  }),
  visibility: ['public'],
  writers: [AGENT('connector')],
  expiry: { default: YEAR, max: null },
  example: {
    kind: 'news',
    title: 'Uzavírka Husova náměstí',
    url: 'https://example.org/aktuality/uzavirka',
    source: { name: 'Web města (příklad)', url: 'https://example.org/', fetchedAt: EX.soon },
  },
});

export const place = defineRecordType({
  type: 'city.beroun.geo.place',
  title: 'místo',
  description:
    'Místo na mapě: zajímavost, hřiště, parkoviště, nabíječka, místo průvodce. Se zdrojem, pokud je převzaté.',
  usedBy: ['04', '11', '08'],
  body: s.object({
    name: text(200, 1),
    kind: s.string({ maxLength: 60 }),
    location: point,
    municipality: s.optional(text(100)),
    text: s.optional(text(5000)),
    url: s.optional(s.string({ format: 'uri', maxLength: 2000 })),
    groups: s.optional(s.array(s.string({ maxLength: 40 }), { maxLength: 20 })),
    media: s.optional(s.array(media, { maxLength: 10 })),
    source: s.optional(source),
  }),
  visibility: ['public'],
  writers: [AGENT('connector'), INSTANCE, INSTITUTION],
  expiry: { default: YEAR, max: null },
  geoField: 'location',
  example: { name: 'Městská hora', kind: 'viewpoint', location: EX.square, municipality: 'Beroun' },
});

export const alert = defineRecordType({
  type: 'city.beroun.city.alert',
  title: 'krizové upozornění',
  description:
    'Upozornění města: informace, pozor, nebezpečí. Platí do své expirace. Ukáže se nad vším v aplikaci i na displeji.',
  usedBy: ['08', '14'],
  body: s.object({
    level: s.enum(['info', 'warning', 'danger']),
    title: text(120, 1),
    text: text(2000),
    area: s.optional(text(200)),
  }),
  visibility: ['public'],
  writers: [INSTANCE, INSTITUTION],
  expiry: { default: DAY, max: 30 * DAY, cityArchive: false },
  example: { level: 'warning', title: 'Vysoká hladina Berounky', text: 'Nechoď k řece.' },
});

export const defect = defineRecordType({
  type: 'city.beroun.city.defect',
  title: 'hlášení závady',
  description:
    'Závada ve městě s přesným místem závady (ne polohou člověka), druhem, popisem a fotkou.',
  usedBy: ['08'],
  body: s.object({
    kind: s.string({
      maxLength: 40,
      knownValues: ['road', 'light', 'waste', 'greenery', 'playground', 'vandalism', 'other'],
    }),
    text: text(1000),
    location: point,
    media: s.optional(s.array(media, { maxLength: 4 })),
  }),
  visibility: ['public'],
  writers: [PERSON('visitor')],
  expiry: { default: YEAR, max: YEAR },
  geoField: 'location',
  rateLimit: { count: 30, perSeconds: DAY },
  example: { kind: 'light', text: 'Nesvítí lampa u lávky.', location: EX.square },
});

export const defectStatus = defineRecordType({
  type: 'city.beroun.city.defectStatus',
  title: 'stav závady',
  description: 'Instituce závadu převzala nebo vyřešila, s veřejnou odpovědí.',
  usedBy: ['08'],
  body: s.object({
    defect: hashRef(),
    status: s.enum(['reported', 'accepted', 'resolved']),
    text: s.optional(text(1000)),
  }),
  visibility: ['public'],
  writers: [INSTITUTION],
  expiry: { default: YEAR, max: YEAR },
  subjectField: 'defect',
  example: {
    defect: EX.hash,
    status: 'accepted',
    text: 'Technické služby to mají v plánu na zítra.',
  },
});

export const note = defineRecordType({
  type: 'city.beroun.demo.note',
  title: 'ukázkový záznam',
  description:
    'Krátký text z ukázkové funkce. Slouží jako vzor pro ostatní balíky a k ověření celé cesty záznamu. Zmizí za den.',
  usedBy: ['01', '02'],
  body: s.object({
    text: text(280, 1),
  }),
  visibility: ['public'],
  writers: [PERSON('anonymous')],
  expiry: { default: DAY, max: DAY },
  rateLimit: { count: 200, perSeconds: HOUR },
  example: { text: 'Ahoj, Berouně!' },
});

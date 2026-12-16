/**
 * Identity and trust: identity, device keys, revocation, credentials, friends,
 * institutions, membership, delegation, recognition of instances, checkpoint.
 */
import { did, datetime, hashRef, signedCode, text } from '../common.js';
import { DAY, defineRecordType, type WriterRule } from '../define.js';
import { AGENT_ROLES, MEMBER_ROLES, TIERS } from '../ids.js';
import { s } from '../schema.js';
import { EX } from './examples.js';

export const PERSON = (minTier: (typeof TIERS)[number]): WriterRule => ({
  kind: 'person',
  minTier,
});
export const INSTITUTION: WriterRule = { kind: 'institution' };
export const INSTITUTION_ADMIN: WriterRule = { kind: 'institution', roles: ['admin'] };
export const INSTANCE: WriterRule = { kind: 'instance' };
export const AGENT = (role: (typeof AGENT_ROLES)[number]): WriterRule => ({ kind: 'agent', role });

const PERMANENT = { default: null, max: null } as const;

export const identity = defineRecordType({
  type: 'city.beroun.actor.identity',
  title: 'identita',
  description:
    'Založení identity a její veřejný profil. První záznam podepíše první klíč zařízení a z něj vznikne číslo identity. Další záznamy tohoto typu profil mění, platí poslední.',
  usedBy: ['03'],
  body: s.object({
    nickname: text(40, 1),
    realName: s.optional(text(100)),
    showRealName: s.optional(s.boolean()),
  }),
  visibility: ['public'],
  writers: [PERSON('anonymous')],
  expiry: PERMANENT,
  rateLimit: { count: 30, perSeconds: DAY },
  example: { nickname: 'Liška z Plzeňky' },
});

export const deviceKey = defineRecordType({
  type: 'city.beroun.actor.deviceKey',
  title: 'klíč zařízení',
  description:
    'Připojí další klíč zařízení k identitě. Podepíše ho platný klíč téže identity (druhé zařízení), nebo instance při obnově (banka, úřad, rodič).',
  usedBy: ['03'],
  body: s.object({
    identity: did('identita, ke které se klíč připojuje'),
    key: did('nový klíč ve tvaru did:key'),
    label: s.optional(text(60)),
  }),
  visibility: ['public'],
  writers: [PERSON('anonymous'), INSTANCE],
  expiry: PERMANENT,
  subjectField: 'identity',
  example: { identity: EX.identity, key: EX.deviceKey2, label: 'tablet' },
});

export const keyRevocation = defineRecordType({
  type: 'city.beroun.actor.keyRevocation',
  title: 'revokace klíče',
  description:
    'Klíč přestává platit od chvíle, kdy server revokaci přijal. Starší záznamy podepsané tím klíčem platí dál, nové server odmítne.',
  usedBy: ['03'],
  body: s.object({
    identity: did(),
    key: did(),
    reason: s.optional(s.string({ knownValues: ['lost', 'stolen', 'replaced', 'other'] })),
  }),
  visibility: ['public'],
  writers: [PERSON('anonymous'), INSTANCE],
  expiry: PERMANENT,
  subjectField: 'identity',
  example: { identity: EX.identity, key: EX.deviceKey2, reason: 'lost' },
});

export const credential = defineRecordType({
  type: 'city.beroun.actor.credential',
  title: 'potvrzení',
  description:
    'Podepsané tvrzení ověřovací služby instance o stupni identity, případně věkové skupině a rodiči. Jen to, co je potřeba, žádné jméno ani datum narození. Platí poslední potvrzení instance pro danou identitu.',
  usedBy: ['03', '09'],
  body: s.object({
    subject: did('ověřená identita'),
    tier: s.enum(TIERS),
    ageGroup: s.optional(s.string({ knownValues: ['under13', '13to15', '15to18', 'adult'] })),
    guardian: s.optional(did('rodič u dětského účtu')),
    method: s.optional(
      s.string({ knownValues: ['bank', 'stateId', 'office', 'parent', 'federation'] }),
    ),
    validUntil: s.optional(datetime()),
  }),
  visibility: ['public', 'private'],
  writers: [INSTANCE],
  expiry: PERMANENT,
  subjectField: 'subject',
  example: { subject: EX.identity, tier: 'citizen', ageGroup: 'adult', method: 'bank' },
});

export const friendship = defineRecordType({
  type: 'city.beroun.actor.friendship',
  title: 'kámošství',
  description:
    'Vazba potvrzená naživo: autor naskenoval podepsaný kód kámoše. Kód je v záznamu jako důkaz. Kámošství vzniká, když ho zapíšou oba.',
  usedBy: ['03'],
  body: s.object({
    friend: did(),
    code: signedCode,
  }),
  visibility: ['public'],
  writers: [PERSON('visitor')],
  expiry: PERMANENT,
  subjectField: 'friend',
  example: { friend: EX.identity2, code: EX.code },
});

export const guardianSettings = defineRecordType({
  type: 'city.beroun.actor.guardianSettings',
  title: 'nastavení dohledu',
  description:
    'Rodič nastavuje, co dítě smí: jestli musí schvalovat kámoše, jestli smí reagovat na nabídky, a které kámoše už schválil. Podepisuje ho rodič z potvrzení dítěte (guardian), platí poslední záznam pro dítě. Vidí ho jen rodič a dítě.',
  usedBy: ['03', '05', '06'],
  body: s.object({
    child: did('dítě, pro které rodič nastavuje'),
    approveFriends: s.boolean({ description: 'dítě smí přidat kámoše jen se schválením' }),
    allowOfferReactions: s.boolean({ description: 'dítě smí reagovat na nabídky' }),
    approvedFriends: s.array(did(), { maxLength: 200 }),
    hideLabeled: s.optional(
      s.boolean({
        description:
          'příspěvky s moderátorským štítkem se dítěti skryjí úplně (výchozí), jinak jen za upozornění',
      }),
    ),
  }),
  visibility: ['private'],
  writers: [PERSON('visitor')],
  expiry: PERMANENT,
  subjectField: 'child',
  rateLimit: { count: 200, perSeconds: DAY },
  example: {
    child: EX.identity2,
    approveFriends: true,
    allowOfferReactions: false,
    approvedFriends: [EX.identity],
  },
});

export const institution = defineRecordType({
  type: 'city.beroun.org.institution',
  title: 'instituce',
  description:
    'Založení instituce (odbor, škola, spolek, podnik) se skutečným názvem. Zakládá ji instance svým klíčem. Číslo instituce se odvodí z otisku tohoto záznamu.',
  usedBy: ['03', '07', '10'],
  body: s.object({
    name: text(200, 1),
    kind: s.string({
      knownValues: [
        'office',
        'department',
        'school',
        'library',
        'museum',
        'club',
        'business',
        'other',
      ],
    }),
    description: s.optional(text(2000)),
    parent: s.optional(did('nadřazená instituce, například úřad u odboru')),
    url: s.optional(s.string({ format: 'uri', maxLength: 2000 })),
  }),
  visibility: ['public'],
  writers: [INSTANCE],
  expiry: PERMANENT,
  example: { name: 'Odbor dopravy', kind: 'department', description: 'Silnice, parkování, MHD.' },
});

export const membership = defineRecordType({
  type: 'city.beroun.org.membership',
  title: 'členství',
  description:
    'Člen instituce a jeho role: správce, člen, jen čtení. Role „removed“ členství ukončí. Platí poslední záznam pro dvojici instituce a člen. Píše instance nebo správce instituce.',
  usedBy: ['03', '07', '10'],
  body: s.object({
    institution: did(),
    member: did(),
    role: s.enum(MEMBER_ROLES),
    title: s.optional(text(100)),
  }),
  visibility: ['public'],
  writers: [INSTANCE, INSTITUTION_ADMIN],
  expiry: PERMANENT,
  subjectField: 'member',
  example: {
    institution: EX.institution,
    member: EX.identity,
    role: 'member',
    title: 'referentka',
  },
});

export const delegation = defineRecordType({
  type: 'city.beroun.trust.delegation',
  title: 'pověření',
  description:
    'Instance pověřuje agenta (moderátor, konektor, asistent, vydavatel lístků) nebo provozovatele jeho klíčem na omezenou dobu. Server vydá pověření při startu pro každý klíč agenta. Bez platného pověření provozovatele instance nepřijímá zápisy (balík 14); odvolání je smazání pověření autorem (retraction).',
  usedBy: ['12', '14'],
  body: s.object({
    agent: did(),
    role: s.enum(AGENT_ROLES),
    key: did(),
    validUntil: datetime(),
  }),
  visibility: ['public'],
  writers: [INSTANCE],
  expiry: PERMANENT,
  subjectField: 'agent',
  example: {
    agent: 'did:demo:agent:moderator',
    role: 'moderator',
    key: EX.deviceKey2,
    validUntil: EX.later,
  },
});

export const recognition = defineRecordType({
  type: 'city.beroun.trust.recognition',
  title: 'uznání instance',
  description:
    'Instance uznává jinou instanci ve vyjmenovaném rozsahu. Ověřený člověk z uznané instance je tu návštěvníkem.',
  usedBy: ['03', '14'],
  body: s.object({
    instance: s.string({ minLength: 1, maxLength: 64, description: 'id uznané instance' }),
    scopes: s.array(s.string({ knownValues: ['identity', 'witness', 'coldCopy', 'content'] }), {
      minLength: 1,
      maxLength: 10,
    }),
    validUntil: s.optional(datetime()),
  }),
  visibility: ['public'],
  writers: [INSTANCE],
  expiry: PERMANENT,
  example: { instance: 'kralovy-dvur', scopes: ['identity', 'witness'] },
});

export const checkpoint = defineRecordType({
  type: 'city.beroun.trust.checkpoint',
  title: 'seznam',
  description:
    'Podepsaný seznam otisků záznamů, které instance přijala od minulého seznamu. Vydává ho server jednou za minutu. Záznam platí od chvíle, kdy se objevil v seznamu.',
  usedBy: ['14'],
  body: s.object({
    seq: s.integer({ minimum: 1 }),
    previous: s.optional(hashRef('otisk předchozího seznamu')),
    hashes: s.array(hashRef(), { maxLength: 100_000 }),
  }),
  visibility: ['public'],
  writers: [INSTANCE],
  expiry: PERMANENT,
  acceptFromClients: false,
  example: { seq: 2, previous: EX.hash2, hashes: [EX.hash] },
});

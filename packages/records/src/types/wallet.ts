/**
 * Wallet: parking tickets, fee payments and cards. Added by package 08.
 * All of them are private to their author; payments in the demo are not real.
 */
import { datetime, hashRef, text } from '../common.js';
import { DAY, defineRecordType } from '../define.js';
import { s } from '../schema.js';
import { EX } from './examples.js';
import { PERSON } from './identity.js';

function plusDays(iso: string, days: number): Date {
  return new Date(Date.parse(iso) + days * DAY * 1000);
}

const MAX_TICKET_MS = 24 * 60 * 60 * 1000;

export const parkingTicket = defineRecordType({
  type: 'city.beroun.wallet.parkingTicket',
  title: 'parkovací lístek',
  description:
    'Lístek na parkování ve městě: zóna, SPZ, od kdy do kdy a cena. Prodloužení je nový lístek, který odkazuje na předchozí. V demu se neplatí skutečně.',
  usedBy: ['08'],
  body: s.object({
    zone: s.string({ minLength: 1, maxLength: 40 }),
    plate: s.string({ minLength: 2, maxLength: 12 }),
    startsAt: datetime(),
    endsAt: datetime(),
    amount: s.integer({ minimum: 0, maximum: 100_000, description: 'cena v Kč, v demu naoko' }),
    extends: s.optional(hashRef('lístek, který toto prodlužuje')),
  }),
  visibility: ['private'],
  writers: [PERSON('visitor')],
  expiry: { default: (body) => plusDays(body.endsAt, 30), max: 90 * DAY },
  rateLimit: { count: 60, perSeconds: DAY },
  check: ({ body }) => {
    const from = Date.parse(body.startsAt);
    const to = Date.parse(body.endsAt);
    if (!(to > from)) return [{ path: 'body.endsAt', message: 'Lístek musí končit po začátku.' }];
    if (to - from > MAX_TICKET_MS) {
      return [{ path: 'body.endsAt', message: 'Jeden lístek platí nejvýš 24 hodin.' }];
    }
    return [];
  },
  example: {
    zone: 'A',
    plate: '1AB 2345',
    startsAt: EX.soon,
    endsAt: EX.soonEnd,
    amount: 60,
  },
});

export const feePayment = defineRecordType({
  type: 'city.beroun.wallet.feePayment',
  title: 'zaplacený poplatek',
  description:
    'Zaplacený místní poplatek (pes, odpad) za období. V demu se neplatí skutečně, záznam jen ukazuje, že tlačítko „zaplatit“ proběhlo.',
  usedBy: ['08'],
  body: s.object({
    fee: s.enum(['dog', 'waste']),
    period: s.string({ minLength: 4, maxLength: 20, description: 'například rok 2026' }),
    amount: s.integer({ minimum: 0, maximum: 100_000, description: 'částka v Kč, v demu naoko' }),
    note: s.optional(text(200)),
  }),
  visibility: ['private'],
  writers: [PERSON('resident')],
  expiry: { default: 3 * 365 * DAY, max: 3 * 365 * DAY },
  rateLimit: { count: 30, perSeconds: DAY },
  example: { fee: 'dog', period: '2026', amount: 200 },
});

export const walletCard = defineRecordType({
  type: 'city.beroun.wallet.card',
  title: 'průkazka',
  description:
    'Karta v peněžence: průkazka do knihovny nebo vstup. Kód k ukázání vzniká v telefonu. V demu kartu nevydává knihovna ani provozovatel, přidáš si ji sám.',
  usedBy: ['08'],
  body: s.object({
    kind: s.enum(['library', 'entry']),
    title: text(100, 1),
    number: s.string({ minLength: 1, maxLength: 40, description: 'číslo karty, v demu vymyšlené' }),
    issuer: s.optional(text(100)),
    validTo: s.optional(datetime()),
  }),
  visibility: ['private'],
  writers: [PERSON('resident')],
  expiry: { default: 365 * DAY, max: 5 * 365 * DAY },
  rateLimit: { count: 20, perSeconds: DAY },
  example: { kind: 'library', title: 'Městská knihovna', number: 'DEMO-0001' },
});

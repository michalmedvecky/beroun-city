/**
 * Neighbours, part two: use of a shared charger and reports of offers.
 * Offers, exchanges, permits and reservations are in services.ts.
 */
import { datetime, did, hashRef, text } from '../common.js';
import { DAY, defineRecordType } from '../define.js';
import { s } from '../schema.js';
import { EX } from './examples.js';
import { INSTITUTION, PERSON } from './identity.js';

const YEAR = 365 * DAY;

export const usage = defineRecordType({
  type: 'city.beroun.market.usage',
  title: 'průběh nabíjení',
  description:
    'Co se stalo na sdílené nabíječce po ověření povolenky: začalo, skončilo (se spotřebou a částkou) a majitel potvrdil zaplacení. Podepisuje majitel nabíječky (v demu ji hraje virtuální nabíječka pod jeho klíčem). Platí poslední záznam k povolence.',
  usedBy: ['06'],
  body: s.object({
    offer: hashRef(),
    permit: hashRef('povolenka, podle které se nabíjelo'),
    holder: did('řidič'),
    status: s.enum(['started', 'ended', 'paid']),
    startedAt: s.optional(datetime()),
    endedAt: s.optional(datetime()),
    energyWh: s.optional(
      s.integer({ minimum: 0, maximum: 500_000, description: 'spotřeba ve watthodinách' }),
    ),
    amount: s.optional(
      s.integer({ minimum: 0, maximum: 10_000_000, description: 'částka v haléřích' }),
    ),
    paymentCode: s.optional(
      s.string({ maxLength: 300, description: 'česká QR platba (SPD) na účet majitele' }),
    ),
  }),
  visibility: ['private', 'encrypted'],
  writers: [PERSON('visitor'), INSTITUTION],
  expiry: { default: YEAR, max: YEAR },
  subjectField: 'offer',
  example: {
    offer: EX.hash,
    permit: EX.hash2,
    holder: EX.identity2,
    status: 'ended',
    startedAt: EX.soon,
    endedAt: EX.soonEnd,
    energyWh: 12_400,
    amount: 8_680,
    paymentCode: 'SPD*1.0*ACC:CZ6508000000192000145399*AM:86.80*CC:CZK*MSG:Nabijeni (demo)',
  },
});

export const marketReport = defineRecordType({
  type: 'city.beroun.market.report',
  title: 'nahlášení nabídky',
  description:
    'Člověk nahlásí nabídku moderátorům. Neveřejné, čte ho jen autor nahlášení. Moderátorský pohled na hlášení patří balíkům moderace.',
  usedBy: ['06', '05'],
  body: s.object({
    subject: hashRef('nahlášená nabídka'),
    reason: s.enum(['scam', 'dangerous', 'business', 'inappropriate', 'other']),
    text: s.optional(text(500)),
  }),
  visibility: ['private'],
  writers: [PERSON('visitor')],
  expiry: { default: 90 * DAY, max: YEAR },
  subjectField: 'subject',
  rateLimit: { count: 20, perSeconds: DAY },
  example: { subject: EX.hash, reason: 'scam', text: 'Chce platbu předem a nechce se potkat.' },
});

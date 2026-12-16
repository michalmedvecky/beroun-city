/**
 * Rules of the neighbours' market, checked when a record is received (ingest
 * hooks). They run on top of the common checks of package 02:
 *
 * - the bazaar is only for people; a business offers only under its name,
 * - a child under 15 reacts only with the parent's approval,
 * - a visitor reacts only to parking and charging,
 * - reservations and permits follow the owner's rules (times, who, taken slots),
 * - a charger starts only for a valid permit in its time,
 * - no new reservation until the owner confirms payment of the last charging.
 */
import {
  RecordError,
  RecordTypes,
  type BodyOf,
  type SignedRecord,
  type TimeRange,
} from '@beroun/records';
import type { IngestContext } from '../../records/index.js';
import { effectiveFriends, guardianSettingsOf } from '../identity/index.js';
import type { ServerContext } from '../registry.js';
import {
  knownOffer,
  latestUsages,
  liveOffer,
  permitByHash,
  permitsOf,
  isChildUnder15,
  unpaidUsage,
  type OfferView,
} from './state.js';

export const PARKING_OR_CHARGING = new Set(['parking', 'charging']);
/** Tolerance before the start of a window, in ms: a charger may be a bit early. */
export const EARLY_MS = 2 * 60_000;
const MAX_WINDOW_MS = 24 * 3_600_000;
const MAX_AHEAD_MS = 60 * 24 * 3_600_000;

export function refuse(message: string): RecordError {
  return new RecordError('forbidden', message, [], 403);
}

function bad(path: string, message: string): RecordError {
  return new RecordError('invalid_schema', message, [{ path, message }], 400);
}

export function overlaps(a: TimeRange, b: TimeRange): boolean {
  return Date.parse(a.from) < Date.parse(b.to) && Date.parse(b.from) < Date.parse(a.to);
}

function inside(inner: TimeRange, outer: TimeRange): boolean {
  return (
    Date.parse(inner.from) >= Date.parse(outer.from) && Date.parse(inner.to) <= Date.parse(outer.to)
  );
}

function checkWindow(window: TimeRange, now: number, path: string): void {
  const from = Date.parse(window.from);
  const to = Date.parse(window.to);
  if (!(to > from)) throw bad(path, 'Konec musí být po začátku.');
  if (to - from > MAX_WINDOW_MS) throw bad(path, 'Termín smí trvat nejvýš 24 hodin.');
  if (to <= now) throw bad(path, 'Tenhle termín už skončil.');
  if (from > now + MAX_AHEAD_MS) throw bad(path, 'Rezervovat jde nejvýš dva měsíce dopředu.');
}

/** Is a reaction (reservation, exchange) from `identity` to this offer allowed by age and tier? */
function checkReactor(ctx: ServerContext, identity: string, offer: OfferView): void {
  const records = ctx.records;
  if (isChildUnder15(records, identity)) {
    if (!guardianSettingsOf(records, identity)?.allowOfferReactions) {
      throw refuse(
        'Do 15 let můžeš na nabídky reagovat jen se schválením rodiče. Poproś ho o to v nastavení dohledu.',
      );
    }
  }
  if (!PARKING_OR_CHARGING.has(offer.record.body.kind)) {
    const tier = records.effectiveTier(identity, offer.record.instance).tier;
    if (tier !== 'resident' && tier !== 'citizen') {
      throw refuse(
        'Návštěvník může reagovat jen na parkování a nabíjení. Ostatní nabídky jsou pro lidi z Berouna.',
      );
    }
  }
}

function audienceHas(record: SignedRecord, identity: string): boolean {
  return (record.audience ?? []).includes(identity);
}

export function installHooks(ctx: ServerContext): void {
  const { records } = ctx;

  // -------------------------------------------------------------- offers
  records.addIngestHook(RecordTypes.offer.type, ({ record, internal }: IngestContext) => {
    if (internal) return;
    const body = record.body as BodyOf<'offer'>;
    if (record.actingFor) {
      // Businesses have their own tab: only a business, only a sale or discount.
      const row = records.institution(record.actingFor);
      const kind = row?.json
        ? (JSON.parse(row.json) as SignedRecord<string, BodyOf<'institution'>>).body.kind
        : null;
      if (kind !== 'business') {
        throw refuse('Bazar je jen pro lidi. Spolky a úřady do něj nabídky nevkládají.');
      }
      if (body.kind !== 'sell') {
        throw refuse(
          'Bazar je jen pro lidi. Podnik může vložit jen nabídku na kartu (sleva, akce) do záložky Podniky.',
        );
      }
      if (body.charger || body.windows?.length) {
        throw refuse('Nabídka podniku nemá nabíječku ani časová okna.');
      }
      return;
    }
    if (body.charger && body.kind !== 'charging') {
      throw bad('body.charger', 'Pravidla nabíječky patří jen k nabíjení.');
    }
    if (body.series) {
      const first = knownOffer(records, body.series);
      if (!first || first.record.author !== record.author) {
        throw bad('body.series', 'Prodloužit jde jen vlastní nabídka.');
      }
    }
    for (const [index, window] of (body.windows ?? []).entries()) {
      if (!(Date.parse(window.to) > Date.parse(window.from))) {
        throw bad(`body.windows.${index}`, 'Konec musí být po začátku.');
      }
    }
  });

  // -------------------------------------------------------------- reservations
  records.addIngestHook(RecordTypes.reservation.type, ({ record, now, internal }) => {
    if (internal) return;
    const body = record.body as BodyOf<'reservation'>;
    const offer = liveOffer(records, body.offer);
    if (!offer) throw refuse('Tahle nabídka už není na světě.');
    const owner = offer.record.author;
    if (owner === record.author) throw refuse('Vlastní nabídku si rezervovat nemusíš.');
    const kind = offer.record.body.kind;
    const charger = offer.record.body.charger;
    if (kind !== 'parking' && !(kind === 'charging' && charger)) {
      throw refuse('Tohle se nerezervuje v aplikaci. Domluv se s majitelem zprávou.');
    }
    if (record.instance !== offer.record.instance) {
      throw refuse('Rezervace musí patřit do stejné instance jako nabídka.');
    }
    if (!audienceHas(record, owner)) {
      throw bad('audience', 'Rezervace musí být adresovaná majiteli nabídky.');
    }
    checkReactor(ctx, record.author, offer);
    checkWindow(body.window, now, 'body.window');
    const windows = offer.record.body.windows;
    if (windows?.length && !windows.some((w) => inside(body.window, w))) {
      throw refuse('Majitel nabízí jiné časy. Vyber termín z jeho nabídky.');
    }
    const friendsOnly = charger?.who === 'friends' || offer.record.body.friendsOnly === true;
    if (friendsOnly && !effectiveFriends(records, owner).includes(record.author)) {
      throw refuse('Tohle je jen pro kámoše majitele.');
    }
    if (permitsOf(records, body.offer).some((p) => overlaps(p.record.body.window, body.window))) {
      throw refuse('V tomhle termínu už je povolenka pro někoho jiného.');
    }
    if (unpaidUsage(records, owner, record.author)) {
      throw refuse(
        'Minulé nabíjení ještě není zaplacené. Dokud majitel nepotvrdí platbu, další rezervaci neuděláš.',
      );
    }
  });

  // -------------------------------------------------------------- permits
  records.addIngestHook(RecordTypes.permit.type, ({ record, now, internal }) => {
    if (internal) return;
    const body = record.body as BodyOf<'permit'>;
    const offer = liveOffer(records, body.offer);
    if (!offer) throw refuse('Tahle nabídka už není na světě.');
    if (record.actingFor || offer.record.author !== record.author) {
      throw refuse('Povolenku smí vydat jen majitel nabídky.');
    }
    if (!PARKING_OR_CHARGING.has(offer.record.body.kind)) {
      throw refuse('Povolenka patří jen k parkování a nabíjení.');
    }
    if (body.holder === record.author) throw refuse('Povolenku sobě vydávat nemusíš.');
    if (!records.identityExists(body.holder)) throw refuse('Tenhle člověk tu neexistuje.');
    if (!audienceHas(record, body.holder)) {
      throw bad('audience', 'Povolenka musí být adresovaná držiteli.');
    }
    checkWindow(body.window, now, 'body.window');
    const windows = offer.record.body.windows;
    if (windows?.length && !windows.some((w) => inside(body.window, w))) {
      throw refuse('Termín je mimo časy, které nabízíš.');
    }
    const charger = offer.record.body.charger;
    if (
      charger?.who === 'friends' &&
      !effectiveFriends(records, record.author).includes(body.holder)
    ) {
      throw refuse('Pravidla tvojí nabíječky pouští jen kámoše.');
    }
    if (permitsOf(records, body.offer).some((p) => overlaps(p.record.body.window, body.window))) {
      throw refuse('V tomhle termínu už povolenka existuje.');
    }
    if (unpaidUsage(records, record.author, body.holder)) {
      throw refuse('Držitel ještě nezaplatil minulé nabíjení. Potvrď nejdřív platbu.');
    }
  });

  // -------------------------------------------------------------- usage (charger)
  records.addIngestHook(RecordTypes.usage.type, ({ record, now, internal }) => {
    if (internal) return;
    const body = record.body as BodyOf<'usage'>;
    const offer = liveOffer(records, body.offer);
    if (!offer || offer.record.author !== record.author || record.actingFor) {
      throw refuse('Průběh nabíjení zapíše jen nabíječka majitele nabídky.');
    }
    const charger = offer.record.body.charger;
    if (offer.record.body.kind !== 'charging' || !charger) {
      throw refuse('Tahle nabídka není sdílená nabíječka.');
    }
    const permit = permitByHash(records, body.permit);
    if (
      !permit ||
      permit.record.body.offer !== body.offer ||
      permit.record.author !== record.author
    ) {
      throw refuse('Povolenka nepatří k téhle nabíječce.');
    }
    if (permit.record.body.holder !== body.holder) {
      throw refuse('Povolenka patří někomu jinému.');
    }
    const previous = latestUsages(records, { offer: body.offer, permit: body.permit })[0];
    const window = permit.record.body.window;
    if (body.status === 'started') {
      if (previous) throw refuse('Tahle povolenka už byla použitá.');
      if (now < Date.parse(window.from) - EARLY_MS) {
        throw refuse('Povolenka ještě neplatí, začíná později.');
      }
      if (now > Date.parse(window.to)) throw refuse('Povolence skončila platnost.');
      if (!body.startedAt) throw bad('body.startedAt', 'Chybí čas začátku.');
      return;
    }
    if (!previous) throw refuse('Nabíjení nezačalo, nejde ho ukončit.');
    if (body.status === 'ended') {
      if (previous.body.status !== 'started') throw refuse('Tohle nabíjení už skončilo.');
      if (body.energyWh === undefined || body.amount === undefined || !body.endedAt) {
        throw bad('body', 'U konce nabíjení musí být spotřeba, částka a čas konce.');
      }
      const expected = Math.ceil((body.energyWh * charger.pricePerKwh) / 1000);
      if (body.amount !== expected) {
        throw bad('body.amount', `Částka nesedí se spotřebou a cenou (${expected} haléřů).`);
      }
      return;
    }
    if (previous.body.status !== 'ended') {
      throw refuse('Zaplatit jde jen skončené nabíjení, které ještě nebylo zaplacené.');
    }
  });

  // -------------------------------------------------------------- exchanges
  records.addIngestHook(RecordTypes.exchange.type, ({ record, internal }) => {
    if (internal) return;
    const body = record.body as BodyOf<'exchange'>;
    if (record.actingFor) throw refuse('Výměna je mezi lidmi, ne za instituci.');
    const offer = knownOffer(records, body.offer);
    if (!offer) throw refuse('Tahle nabídka tu není.');
    if (body.counterpart === record.author) throw refuse('Sám se sebou nic nevyměníš.');
    const owner = offer.record.author;
    if (record.author !== owner && body.counterpart !== owner) {
      throw refuse('Výměna se potvrzuje mezi majitelem nabídky a tím, kdo na ni reagoval.');
    }
    if (offer.record.actingFor) throw refuse('U nabídek podniků se výměny nepočítají.');
    if (!records.identityExists(body.counterpart)) throw refuse('Tenhle člověk tu neexistuje.');
    if (!audienceHas(record, body.counterpart)) {
      throw bad('audience', 'Potvrzení musí být adresované druhé straně.');
    }
    if (record.author !== owner) checkReactor(ctx, record.author, offer);
  });
}

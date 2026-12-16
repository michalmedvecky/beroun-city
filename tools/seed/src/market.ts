/**
 * Sousedé, Podniky and Soukromé zprávy: offers (one type for everything),
 * businesses' offers, exchanges, reservations, permits and conversations.
 */
import { coarse, nearCentre } from './geo.js';
import { recent } from './social.js';
import { BUSINESS_OFFERS, CHAT_LINES, OFFERS } from './texts.js';
import { HOUR, MIN, pragueTime } from './time.js';
import type { InstanceId } from './people.js';
import type { Actor, World } from './world.js';

interface OfferRef {
  hash: string;
  at: number;
  owner: Actor;
  kind: string;
  instance: InstanceId;
}

export async function seedMarket(w: World, friends: Map<string, Set<string>>): Promise<void> {
  const offers: OfferRef[] = [];
  const planned: { at: number; run: () => Promise<void> }[] = [];

  const adults = (instance: InstanceId) =>
    w.writers(instance).filter((a) => a.spec.ageGroup === 'adult');

  // People's offers. Parking and charging offers get time windows in the coming days.
  const berounAdults = adults('beroun');
  for (const [i, offer] of OFFERS.entries()) {
    const owner = berounAdults[(i * 5 + 1) % berounAdults.length] as Actor;
    const at = recent(w, 20);
    const sharing = w.rng.pick(['everyone', 'friends', 'onRequest', 'onRequest'] as const);
    const area = coarse(nearCentre(w.rng, 'beroun'));
    const windows =
      offer.kind === 'parking' || offer.kind === 'charging'
        ? [0, 1, 2, 3].map((d) => ({
            from: new Date(pragueTime(w.t0, d, 8)).toISOString(),
            to: new Date(pragueTime(w.t0, d, 17)).toISOString(),
          }))
        : undefined;
    planned.push({
      at,
      run: async () => {
        const hash = await w.person(
          owner.spec.slug,
          'offer',
          {
            kind: offer.kind,
            title: offer.title,
            text: offer.text,
            area,
            exactLocationSharing: sharing,
            ...(sharing === 'everyone' ? { exactLocation: area } : {}),
            ...(windows ? { windows } : {}),
            ...(offer.conditions ? { conditions: offer.conditions } : {}),
            ...(offer.price ? { price: offer.price } : {}),
            ...(i % 4 === 0 ? { media: [w.image(i)] } : {}),
            ...(offer.kind === 'charging' && offer.title.includes('kámoš')
              ? { friendsOnly: true }
              : {}),
          },
          { at },
        );
        offers.push({ hash, at, owner, kind: offer.kind, instance: 'beroun' });
      },
    });
  }

  // Králův Dvůr: a few offers close to the border, so that they mix by distance.
  const kdAdults = adults('kralovy-dvur');
  const kdOffers = w.rng.sample(OFFERS, 9);
  for (const [i, offer] of kdOffers.entries()) {
    const owner = kdAdults[i % kdAdults.length] as Actor;
    const at = recent(w, 18);
    const area = coarse(nearCentre(w.rng, 'kralovy-dvur', 1200));
    planned.push({
      at,
      run: async () => {
        const hash = await w.person(
          owner.spec.slug,
          'offer',
          {
            kind: offer.kind,
            title: offer.title,
            text: offer.text,
            area,
            exactLocationSharing: 'onRequest',
            ...(offer.conditions ? { conditions: offer.conditions } : {}),
            ...(offer.price ? { price: offer.price } : {}),
          },
          { at },
        );
        offers.push({ hash, at, owner, kind: offer.kind, instance: 'kralovy-dvur' });
      },
    });
  }

  // Businesses: their own tab, always under the (made-up) name of the business.
  for (const [i, offer] of BUSINESS_OFFERS.entries()) {
    const members = w.members(offer.org);
    const author = members[0];
    if (!author) continue;
    const instance = w.org(offer.org).spec.instance;
    const at = recent(w, 14);
    const area = coarse(nearCentre(w.rng, instance, 600));
    planned.push({
      at,
      run: async () => {
        await w.person(
          author.spec.slug,
          'offer',
          {
            kind: 'sell',
            title: offer.title,
            text: offer.text,
            price: offer.price,
            area,
            exactLocationSharing: 'onRequest',
            ...(i % 2 === 0 ? { media: [w.image(i + 4)] } : {}),
          },
          { at, forOrg: offer.org },
        );
      },
    });
  }

  planned.sort((a, b) => a.at - b.at);
  for (const item of planned) await item.run();

  // Exchanges: both sides write, the content stays private.
  const exchangeable = offers.filter(
    (o) => ['lend', 'give', 'sell'].includes(o.kind) && o.instance === 'beroun',
  );
  for (const offer of w.rng.sample(exchangeable, Math.min(10, exchangeable.length))) {
    const counterpart = w.rng.pick(
      berounAdults.filter((a) => a.spec.slug !== offer.owner.spec.slug),
    );
    const at = Math.min(offer.at + w.rng.int(2, 40) * HOUR, w.t0 - MIN);
    for (const [from, to] of [
      [offer.owner, counterpart],
      [counterpart, offer.owner],
    ] as const) {
      await w.person(
        from.spec.slug,
        'exchange',
        { offer: offer.hash, counterpart: to.id },
        { at, visibility: 'private', audience: [to.id] },
      );
    }
  }

  // Reservations and permits for parking and charging.
  for (const offer of offers
    .filter((o) => o.kind === 'parking' || o.kind === 'charging')
    .slice(0, 5)) {
    const holder = w.rng.pick(berounAdults.filter((a) => a.spec.slug !== offer.owner.spec.slug));
    const window = {
      from: new Date(pragueTime(w.t0, 1, 9)).toISOString(),
      to: new Date(pragueTime(w.t0, 1, 12)).toISOString(),
    };
    const at = Math.min(offer.at + 3 * HOUR, w.t0 - MIN);
    await w.person(
      holder.spec.slug,
      'reservation',
      { offer: offer.hash, window, note: 'Přijedu ráno, stačí mi tři hodiny.' },
      { at, visibility: 'private', audience: [offer.owner.id] },
    );
    await w.person(
      offer.owner.spec.slug,
      'permit',
      {
        offer: offer.hash,
        holder: holder.id,
        window,
        rules: 'Neblokuj sousedům výjezd, po odjezdu nahlas spotřebu.',
      },
      { at: Math.min(at + 20 * MIN, w.t0), visibility: 'private', audience: [holder.id] },
    );
  }

  // Conversations between friends and about offers: private, not encrypted (the demo says so).
  const pairs: [Actor, Actor][] = [];
  for (const [a, set] of friends) {
    for (const b of set) {
      const x = w.actor(a);
      const y = w.actor(b);
      if (x.spec.slug < y.spec.slug && x.spec.instance === 'beroun' && y.spec.instance === 'beroun')
        pairs.push([x, y]);
    }
  }
  for (const [x, y] of w.rng.sample(pairs, Math.min(10, pairs.length))) {
    const conversation = `c-${x.spec.slug}-${y.spec.slug}`;
    const count = w.rng.int(3, 6);
    let at = w.t0 - w.rng.int(2, 5 * 24) * HOUR;
    const start = w.rng.int(0, CHAT_LINES.length - 1);
    for (let i = 0; i < count; i++) {
      const from = i % 2 === 0 ? x : y;
      const to = i % 2 === 0 ? y : x;
      at = Math.min(at + w.rng.int(1, 25) * MIN, w.t0 - MIN);
      await w.person(
        from.spec.slug,
        'messageEnvelope',
        {
          conversation,
          encoding: 'plain',
          payload: CHAT_LINES[(start + i) % CHAT_LINES.length] as string,
        },
        { at, visibility: 'private', audience: [to.id] },
      );
    }
  }
}

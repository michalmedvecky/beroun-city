/**
 * Dění: posts, stories, reactions, recipes and a little moderation.
 */
import { POSTS, STORIES, WELCOME_POSTS } from './texts.js';
import { DAY, HOUR, MIN } from './time.js';
import type { InstanceId } from './people.js';
import type { Actor, World } from './world.js';

export interface PostRef {
  hash: string;
  at: number;
  instance: InstanceId;
  author: string;
}

/** A moment skewed to the recent past, so that feeds have fresh and older items. */
export function recent(w: World, maxDays: number, minMs = 10 * MIN): number {
  return w.t0 - Math.round(minMs + w.rng.next() ** 1.6 * (maxDays * DAY - minMs));
}

const REACTIONS = ['like', 'like', 'like', 'heart', 'thanks'] as const;

export async function seedSocial(w: World): Promise<{ posts: PostRef[] }> {
  const posts: PostRef[] = [];
  const add = (hash: string, at: number, instance: InstanceId, author: string) =>
    posts.push({ hash, at, instance, author });

  // People's posts, oldest first so that the server's order follows the time.
  const planned: { at: number; run: () => Promise<void> }[] = [];
  const plan = (at: number, run: () => Promise<void>) => planned.push({ at, run });

  const berounWriters = w
    .writers('beroun')
    .filter((a) => a.spec.ageGroup !== '13to15' || w.rng.chance(0.3));
  const textsBeroun = w.rng.shuffle(POSTS);
  const personPostCount = Math.min(46, textsBeroun.length);
  for (let i = 0; i < personPostCount; i++) {
    const author = berounWriters[i % berounWriters.length] as Actor;
    const text = textsBeroun[i] as (typeof POSTS)[number];
    const at = recent(w, 12);
    // About half of the posts carry a photo, so the picture theme has pictures to show.
    const withImage = w.rng.chance(0.55);
    const friendsOnly = w.rng.chance(0.12);
    plan(at, async () => {
      const hash = await w.person(
        author.spec.slug,
        'post',
        {
          text: text.text,
          tags: text.tags,
          ...(withImage ? { media: [w.image(i)] } : {}),
          ...(friendsOnly ? { friendsOnly: true } : {}),
        },
        { at },
      );
      add(hash, at, 'beroun', author.spec.slug);
    });
  }

  // Welcome posts of newcomers.
  for (const [i, text] of WELCOME_POSTS.entries()) {
    const newcomers = w.find('beroun', (p) => p.tier === 'resident' && p.ageGroup === 'adult');
    const author = i === 0 ? w.actor('tourist') : (newcomers[i % newcomers.length] as Actor);
    const at = recent(w, 6);
    plan(at, async () => {
      const hash = await w.person(
        author.spec.slug,
        'post',
        { text: text.text, tags: text.tags, context: 'Vítej v Berouně' },
        { at },
      );
      add(hash, at, 'beroun', author.spec.slug);
    });
  }

  // Králův Dvůr: smaller set, plus a few visitors from Beroun.
  const kdWriters = w.writers('kralovy-dvur');
  const kdTexts = w.rng.sample(POSTS, 12);
  for (const [i, text] of kdTexts.entries()) {
    const author = kdWriters[i % kdWriters.length] as Actor;
    const at = recent(w, 10);
    plan(at, async () => {
      const hash = await w.person(
        author.spec.slug,
        'post',
        {
          text: text.text.replace('Berounka', 'Berounka').replace('Beroun', 'Králův Dvůr'),
          tags: text.tags,
        },
        { at },
      );
      add(hash, at, 'kralovy-dvur', author.spec.slug);
    });
  }
  for (const [i, slug] of (['cit-1', 'cit-2', 'senior'] as const).entries()) {
    const at = recent(w, 5);
    plan(at, async () => {
      const hash = await w.person(
        slug,
        'post',
        {
          text: [
            'Jedu na kole do Králova Dvora, kdo má tip na dobrou cestu?',
            'Pozdrav sousedům z Berouna! Jsem tu na návštěvě a zkouším nabídky z vašeho města.',
            'Nádraží v Králově Dvoře je moje oblíbené místo na přestup. Tak nějak tu vždycky svítí slunce.',
          ][i] as string,
          tags: ['soused z Berouna'],
        },
        { at, instance: 'kralovy-dvur' },
      );
      add(hash, at, 'kralovy-dvur', slug);
    });
  }

  // Institutions' posts (city, library, museum, culture centre, clubs, businesses).
  const orgPosts: [string, string[]][] = [
    [
      'mu-beroun',
      [
        'Milí sousedé, na webu města najdete rozpis svozu odpadu na další týden.',
        'Připomínáme, že hlasování v Otázce týdne běží. Zapoj se, trvá to deset vteřin.',
        'Zítra bude v ulici Zahořanské krátká uzavírka kvůli opravě. Objízdná trasa je vyznačená.',
      ],
    ],
    [
      'knihovna',
      [
        'Nové knihy jsou na pultu. Nejvíc se dnes půjčovaly deskovky pro rodiny.',
        'V sobotu otevíráme dílnu pro děti. Stačí přijít a půjčit si tužku.',
        'Knihovna zve na kvíz o Berounsku. Týmy do čtyř lidí, přihlášky na místě.',
      ],
    ],
    [
      'muzeum',
      [
        'V muzeu startuje nová prohlídka geologie pro rodiny. Zvu na komentovaný okruh.',
        'Geopark čeká na jarní otevření. Vyrážíme s prohlídkami hned první den.',
      ],
    ],
    [
      'mkc',
      [
        'Nový program kina je venku. Večer komedie, odpoledne pohádky pro děti.',
        'V klubu v pátek zahrají místní kapely. Vstup volný, dobrovolné vstupné pro kapely.',
      ],
    ],
    [
      'sk-pokusny',
      [
        'Hledáme nové děti do přípravky. Stačí sportovní oblečení a chuť si hrát.',
        'Děkujeme všem, kdo přišli v sobotu fandit. Tým se zlepšuje a už se i směje, když prohraje.',
      ],
    ],
    [
      'divadlo-zkouska',
      [
        'Hledáme nové herce. Zkušenosti nepotřebujeme, chuť hrát ano.',
        'Kostýmy z letošního představení bude možné vypůjčit za symbolickou cenu.',
      ],
    ],
    [
      'turisticky-oddil',
      ['V neděli vyrážíme na desetikilometrový výlet. Sraz u nádraží, svačina s sebou.'],
    ],
    [
      'pekarna',
      [
        'Dnes ráno máme nové koláče s tvarohem a mákem. Kdo přijde do osmi, ochutná jako první.',
        'Ve čtvrtek pečeme kváskový chléb. Po obědě už nic nezbude.',
      ],
    ],
    [
      'kavarna',
      [
        'Dnešní tip: domácí zákusek dne. Čeká v lednici u pokladny.',
        'Přijďte si zahrát deskovku. Máme hry pro děti i pro dospělé.',
      ],
    ],
    [
      'cyklo',
      ['Připravili jsme seznam tipů, jak se postarat o kolo před zimou. Najdete ho u pokladny.'],
    ],
    ['kvetinarstvi', ['Dnes máme čerstvé řezané květiny. Stačí říct, na jaký účel, a poradíme.']],
    ['pizzerie', ['Z pece právě vyjela první pizza dne. Přijďte, dokud je horká.']],
    [
      'zahradkari-kd',
      ['V neděli bude u nás výměna sazenic. Přineste přebytky a odneste si, co potřebujete.'],
    ],
    [
      'mu-kralovy-dvur',
      [
        'Vážení sousedé, oznamujeme krátkou odstávku vody v pátek dopoledne. Děkujeme za pochopení.',
      ],
    ],
    ['hospoda-kd', ['V pátek hraje místní kapela. Přijďte si poslechnout a dát si guláš.']],
  ];
  for (const [org, texts] of orgPosts) {
    const members = w.members(org);
    if (!members.length) continue;
    for (const [i, text] of texts.entries()) {
      const author = members[i % members.length] as Actor;
      const at = recent(w, 9);
      const instance = w.org(org).spec.instance;
      const withImage = org === 'muzeum' || org === 'kvetinarstvi' || (org === 'mkc' && i === 0);
      plan(at, async () => {
        const hash = await w.person(
          author.spec.slug,
          'post',
          { text, ...(withImage ? { media: [w.image(i + 2)] } : {}) },
          { at, forOrg: org },
        );
        add(hash, at, instance, author.spec.slug);
      });
    }
  }

  // The offending comment that the moderator labels.
  const troll = berounWriters[5] as Actor;
  const trollAt = w.ago(3 * HOUR);
  let trollHash = '';
  plan(trollAt, async () => {
    trollHash = await w.person(
      troll.spec.slug,
      'post',
      {
        text: 'Ti lidi na radnici jsou banda zbytečných lenochů, kdo to vůbec platí?',
        tags: ['stížnost'],
      },
      { at: trollAt },
    );
    add(trollHash, trollAt, 'beroun', troll.spec.slug);
  });

  planned.sort((a, b) => a.at - b.at);
  for (const item of planned) await item.run();

  // Stories (last 20 hours), disappear after 24 hours.
  const storyWriters = w.writers('beroun').filter((a) => a.spec.ageGroup !== 'under13');
  for (const [i, story] of STORIES.entries()) {
    const author = storyWriters[(i * 3) % storyWriters.length] as Actor;
    const at = w.agoBetween(20 * MIN, 20 * HOUR);
    await w.person(
      author.spec.slug,
      'story',
      {
        text: story.text,
        background: story.background,
        ...(i % 3 !== 2 ? { media: w.image(i + 1) } : {}),
      },
      { at },
    );
  }

  // Reactions on about two thirds of the posts.
  const readers = w.writers('beroun');
  const kdReaders = w.writers('kralovy-dvur');
  for (const post of [...posts].sort((a, b) => a.at - b.at)) {
    if (post.hash === trollHash || !w.rng.chance(0.7)) continue;
    const pool = post.instance === 'beroun' ? readers : kdReaders;
    const count = w.rng.int(1, 7);
    for (const reader of w.rng.sample(pool, count)) {
      if (reader.spec.slug === post.author) continue;
      const at = post.at + Math.round(w.rng.next() * (w.t0 - post.at));
      await w.person(
        reader.spec.slug,
        'reaction',
        { subject: post.hash, value: w.rng.pick(REACTIONS) },
        { at: Math.min(at, w.t0), instance: post.instance },
      );
    }
  }

  // Recipes: who wants to see what. A parent locks the recipe of the child.
  const recipes: [string, string[], 'newest' | 'endingSoon'][] = [
    ['senior', ['city', 'cityOrgs', 'friends'], 'newest'],
    ['parent', ['city', 'clubs', 'friends', 'businesses'], 'newest'],
    ['teenager', ['friends', 'friendsOfFriends', 'clubs'], 'newest'],
    ['tourist', ['tourists', 'cityOrgs', 'imported'], 'endingSoon'],
    [
      w.find('beroun', (p) => p.tier === 'visitor' && !p.persona)[0]?.spec.slug ?? 'cit-6',
      ['city', 'imported'],
      'newest',
    ],
  ];
  for (const [slug, sources, order] of recipes) {
    await w.person(slug, 'recipe', { sources, order }, { at: w.agoBetween(2 * DAY, 15 * DAY) });
  }
  const child = w.find('beroun', (p) => p.guardian === 'cit-1')[0];
  if (child) {
    await w.person(
      'cit-1',
      'recipe',
      {
        sources: ['city', 'cityOrgs', 'clubs'],
        order: 'newest',
        forIdentity: child.id,
        locked: true,
      },
      { at: w.agoBetween(2 * DAY, 15 * DAY) },
    );
  }

  // Moderation: the moderator labels the insulting post, the author appeals.
  if (trollHash) {
    const labelAt = trollAt + 10 * MIN;
    const labelHash = await w.agent(
      'moderator',
      'label',
      {
        subject: trollHash,
        value: 'insult',
        reason: 'Urážka lidí z radnice bez věcného důvodu.',
        model: 'demo-1',
      },
      { at: labelAt, instance: 'beroun' },
    );
    await w.person(
      troll.spec.slug,
      'appeal',
      {
        label: labelHash,
        text: 'Myslel jsem to jako kritiku výdajů, ne jako urážku. Prosím o posouzení člověkem.',
      },
      { at: w.ago(2 * HOUR) },
    );
  }
  const target = posts.find((p) => p.instance === 'beroun' && p.hash !== trollHash);
  if (target) {
    await w.agent(
      'moderator',
      'label',
      { subject: target.hash, value: 'ok', model: 'demo-1' },
      { at: Math.min(target.at + 5 * MIN, w.t0), instance: 'beroun' },
    );
  }
  return { posts };
}

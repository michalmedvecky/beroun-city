/**
 * Dnes v Berouně (alerts), Hlášení závad, Zeptej se radnice and cases.
 * Closures and similar data do not exist openly, so they are made up and say so.
 */
import { nearCentre } from './geo.js';
import { recent } from './social.js';
import { CASE_TOPICS, DEFECTS, DEFECT_ANSWERS, QUESTIONS } from './texts.js';
import { DAY, HOUR, MIN } from './time.js';
import type { Actor, World } from './world.js';

const DEFECT_ORG: Record<string, string> = {
  road: 'odbor-dopravy',
  light: 'odbor-dopravy',
  waste: 'odbor-zivotniho-prostredi',
  greenery: 'odbor-zivotniho-prostredi',
  playground: 'odbor-spravy-majetku',
  vandalism: 'odbor-spravy-majetku',
  other: 'odbor-spravy-majetku',
};

export async function seedTownHall(w: World): Promise<void> {
  // Alerts: written by the town hall (members of the offices), valid for a few days.
  const alerts: {
    org: string;
    level: 'info' | 'warning' | 'danger';
    title: string;
    text: string;
    area: string;
    startedAgo: number;
    endsIn: number;
  }[] = [
    {
      org: 'odbor-zivotniho-prostredi',
      level: 'warning',
      title: 'Zvýšená hladina Berounky',
      text: 'Ukázkové upozornění: hladina řeky mírně stoupá. Nechoď k vodě a hlídej děti. Na webu města sleduj aktuální stav.',
      area: 'Podél řeky',
      startedAgo: 3 * HOUR,
      endsIn: 2 * DAY,
    },
    {
      org: 'odbor-dopravy',
      level: 'info',
      title: 'Ukázková uzavírka: Zahořanská',
      text: 'Ukázková uzavírka kvůli opravě. Objížďka je vyznačená, MHD jede jinou trasou. Tato uzavírka je vymyšlená, otevřená data o uzavírkách nejsou.',
      area: 'Zahořanská',
      startedAgo: 20 * HOUR,
      endsIn: 6 * DAY,
    },
    {
      org: 'odbor-zivotniho-prostredi',
      level: 'info',
      title: 'Ukázková odstávka vody',
      text: 'Ukázková odstávka vody v ulici Bezručova od osmi do dvanácti. Vymyšlená pro demo.',
      area: 'Bezručova',
      startedAgo: 6 * HOUR,
      endsIn: 1 * DAY,
    },
  ];
  for (const alert of alerts) {
    const author = w.members(alert.org)[0] as Actor;
    await w.person(
      author.spec.slug,
      'alert',
      { level: alert.level, title: alert.title, text: alert.text, area: alert.area },
      { at: w.ago(alert.startedAgo), forOrg: alert.org, expiresAt: w.t0 + alert.endsIn },
    );
  }
  await w.person(
    w.members('mu-kralovy-dvur')[0]?.spec.slug as string,
    'alert',
    {
      level: 'info',
      title: 'Ukázková odstávka vody v Králově Dvoře',
      text: 'Ukázková odstávka vody v pátek dopoledne. Vymyšlená pro demo.',
      area: 'Králův Dvůr',
    },
    { at: w.ago(4 * HOUR), forOrg: 'mu-kralovy-dvur', expiresAt: w.t0 + 2 * DAY },
  );

  // Defects with a status from the town hall for about a third.
  const reporters = w
    .writers('beroun')
    .filter((a) => a.spec.ageGroup === 'adult' || a.spec.ageGroup === '15to18');
  const defectRefs: { hash: string; at: number; kind: string }[] = [];
  const planned: { at: number; run: () => Promise<void> }[] = [];
  for (const [i, defect] of DEFECTS.entries()) {
    const author = reporters[(i * 3) % reporters.length] as Actor;
    const at = recent(w, 25);
    const location = nearCentre(w.rng, 'beroun', 1000);
    planned.push({
      at,
      run: async () => {
        const hash = await w.person(
          author.spec.slug,
          'defect',
          {
            kind: defect.kind,
            text: defect.text,
            location,
            ...(i % 4 === 1 ? { media: [w.image(i + 3)] } : {}),
          },
          { at },
        );
        defectRefs.push({ hash, at, kind: defect.kind });
      },
    });
  }
  for (let i = 0; i < 3; i++) {
    const kd = w.writers('kralovy-dvur');
    const author = kd[i % kd.length] as Actor;
    const at = recent(w, 14);
    const location = nearCentre(w.rng, 'kralovy-dvur', 800);
    const text = [
      'U nádraží je rozbitá lavička. Chtělo by to opravit.',
      'Hrbol na cestě ke škole. Auta tam zbytečně brzdí.',
      'Nesvítí lampa na návsi, večer tam není vidět.',
    ][i] as string;
    planned.push({
      at,
      run: async () => {
        await w.person(
          author.spec.slug,
          'defect',
          { kind: i === 2 ? 'light' : 'other', text, location },
          { at },
        );
      },
    });
  }
  planned.sort((a, b) => a.at - b.at);
  for (const item of planned) await item.run();

  // The status of defects: a third accepted, some resolved.
  for (const [i, defect] of defectRefs.entries()) {
    if (i % 3 === 2) continue;
    const org = DEFECT_ORG[defect.kind] as string;
    const clerk = w.members(org)[0] as Actor;
    const answer = DEFECT_ANSWERS[i % DEFECT_ANSWERS.length] as (typeof DEFECT_ANSWERS)[number];
    const at = Math.min(defect.at + w.rng.int(2, 36) * HOUR, w.t0 - MIN);
    await w.person(
      clerk.spec.slug,
      'defectStatus',
      { defect: defect.hash, status: answer.status, text: answer.text },
      { at, forOrg: org },
    );
    // Many neighbours say "me too".
    const supporters = w.rng.sample(w.writers('beroun'), w.rng.int(1, 6));
    for (const person of supporters) {
      await w.person(
        person.spec.slug,
        'reaction',
        { subject: defect.hash, value: 'metoo' },
        { at: Math.min(defect.at + w.rng.int(1, 60) * HOUR, w.t0 - MIN) },
      );
    }
  }

  // Public questions and answers.
  const askers = w
    .writers('beroun')
    .filter((a) => a.spec.ageGroup === 'adult' && !a.spec.memberships.length);
  for (const [i, question] of QUESTIONS.entries()) {
    const asker = askers[(i * 2) % askers.length] as Actor;
    const at = recent(w, 20, 3 * HOUR);
    const hash = await w.person(
      asker.spec.slug,
      'question',
      {
        institution: w.org(question.org).id,
        title: question.title,
        text: question.text,
        topic: question.topic,
      },
      { at },
    );
    if (question.answer) {
      const clerk = w.members(question.org)[0] as Actor;
      await w.person(
        clerk.spec.slug,
        'answer',
        { subject: hash, text: question.answer, kind: 'answer' },
        { at: Math.min(at + w.rng.int(3, 50) * HOUR, w.t0 - MIN), forOrg: question.org },
      );
    }
  }

  // Cases: private conversations with an institution, some closed.
  for (const [i, kase] of CASE_TOPICS.entries()) {
    const citizen = askers[(i * 4 + 1) % askers.length] as Actor;
    const org = w.org(kase.org);
    const clerk = w.members(kase.org)[0] as Actor;
    const at = w.agoBetween(1 * DAY, 9 * DAY);
    const conversation = `case-${citizen.spec.slug}-${kase.org}`;
    const caseHash = await w.person(
      citizen.spec.slug,
      'case',
      { institution: org.id, topic: kase.topic, status: 'open' },
      { at, visibility: 'private', audience: [org.id] },
    );
    await w.person(
      citizen.spec.slug,
      'messageEnvelope',
      { conversation, encoding: 'plain', payload: kase.first },
      { at: at + MIN, visibility: 'private', audience: [org.id] },
    );
    await w.person(
      clerk.spec.slug,
      'messageEnvelope',
      { conversation, encoding: 'plain', payload: kase.reply },
      {
        at: Math.min(at + 5 * HOUR, w.t0 - MIN),
        forOrg: kase.org,
        visibility: 'private',
        audience: [citizen.id],
      },
    );
    if (i % 3 === 2) {
      await w.person(
        clerk.spec.slug,
        'case',
        { institution: org.id, topic: kase.topic, status: 'closed', case: caseHash },
        {
          at: Math.min(at + 2 * DAY, w.t0 - MIN),
          forOrg: kase.org,
          visibility: 'private',
          audience: [citizen.id],
        },
      );
    }
  }
}

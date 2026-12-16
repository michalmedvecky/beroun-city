/**
 * Rozhodování: polls, ballots and votes, citizens' proposals and "what we will do".
 * Votes are signed by one-time keys with no link to a person; the ballot proof
 * is made up (package 09 defines the real one), and the x-ray says so.
 */
import { createRecord, signerFromSeed } from '@beroun/records';
import { createHash } from 'node:crypto';
import { POLLS, PROPOSALS } from './texts.js';
import { DAY, HOUR, MIN } from './time.js';
import type { InstanceId } from './people.js';
import type { Actor, World } from './world.js';

interface PollPlan {
  key: string;
  org: string;
  instance: InstanceId;
  body: {
    title: string;
    question: string;
    options: readonly (readonly [string, string] | readonly [string, string, number])[];
    kind: 'weekly' | 'budget' | 'youthBudget' | 'regional' | 'other';
    mode: 'single' | 'multiple' | 'points';
  };
  createdAgo: number;
  opensAgo: number;
  closesIn: number;
  resultsAtClose: boolean;
  respondByIn?: number;
  votes: number;
  minTier: 'visitor' | 'resident' | 'citizen';
  ageGroups?: string[];
  eligibleInstances: string[];
  commitment?: {
    text: string;
    status: 'planned' | 'inProgress' | 'done' | 'declined';
    dueIn?: number;
  };
}

export async function seedVoting(w: World): Promise<void> {
  const plans: PollPlan[] = [
    {
      key: 'weekly',
      org: 'mu-beroun',
      instance: 'beroun',
      body: { ...POLLS.weekly, options: POLLS.weekly.options, kind: 'weekly', mode: 'single' },
      createdAgo: 3 * DAY,
      opensAgo: 3 * DAY,
      closesIn: 4 * DAY,
      resultsAtClose: false,
      votes: 14,
      minTier: 'resident',
      eligibleInstances: ['beroun'],
    },
    {
      key: 'weeklyClosed',
      org: 'mu-beroun',
      instance: 'beroun',
      body: {
        ...POLLS.weeklyClosed,
        options: POLLS.weeklyClosed.options,
        kind: 'weekly',
        mode: 'single',
      },
      createdAgo: 9 * DAY,
      opensAgo: 9 * DAY,
      closesIn: -2 * DAY,
      resultsAtClose: true,
      respondByIn: -1 * DAY,
      votes: 31,
      minTier: 'resident',
      eligibleInstances: ['beroun'],
    },
    {
      key: 'weeklyOlder',
      org: 'knihovna',
      instance: 'beroun',
      body: {
        ...POLLS.weeklyOlder,
        options: POLLS.weeklyOlder.options,
        kind: 'weekly',
        mode: 'single',
      },
      createdAgo: 30 * DAY,
      opensAgo: 30 * DAY,
      closesIn: -22 * DAY,
      resultsAtClose: true,
      respondByIn: -14 * DAY,
      votes: 28,
      minTier: 'resident',
      eligibleInstances: ['beroun'],
      commitment: {
        text: 'Od příštího měsíce bude knihovna ve čtvrtek otevřená do osmi večer. Po půl roce vyhodnotíme návštěvnost.',
        status: 'inProgress',
        dueIn: 30 * DAY,
      },
    },
    {
      key: 'budget',
      org: 'mu-beroun',
      instance: 'beroun',
      body: { ...POLLS.budget, options: POLLS.budget.options, kind: 'budget', mode: 'multiple' },
      createdAgo: 10 * DAY,
      opensAgo: 10 * DAY,
      closesIn: 20 * DAY,
      resultsAtClose: true,
      votes: 26,
      minTier: 'resident',
      eligibleInstances: ['beroun'],
    },
    {
      key: 'youth',
      org: 'odbor-skolstvi-kultury-sportu',
      instance: 'beroun',
      body: { ...POLLS.youth, options: POLLS.youth.options, kind: 'youthBudget', mode: 'single' },
      createdAgo: 6 * DAY,
      opensAgo: 6 * DAY,
      closesIn: 12 * DAY,
      resultsAtClose: true,
      votes: 4,
      minTier: 'visitor',
      ageGroups: ['13to15', '15to18'],
      eligibleInstances: ['beroun'],
    },
    {
      key: 'kd',
      org: 'mu-kralovy-dvur',
      instance: 'kralovy-dvur',
      body: { ...POLLS.kd, options: POLLS.kd.options, kind: 'weekly', mode: 'single' },
      createdAgo: 2 * DAY,
      opensAgo: 2 * DAY,
      closesIn: 5 * DAY,
      resultsAtClose: false,
      votes: 8,
      minTier: 'visitor',
      eligibleInstances: ['kralovy-dvur', 'beroun'],
    },
  ];

  const eligible = (instance: InstanceId, minTier: PollPlan['minTier'], ageGroups?: string[]) =>
    w.peopleIn(instance).filter((a) => {
      const rank = ['anonymous', 'visitor', 'resident', 'citizen'].indexOf(a.spec.tier);
      const need = ['anonymous', 'visitor', 'resident', 'citizen'].indexOf(minTier);
      if (rank < need || a.spec.ageGroup === 'under13') return false;
      return ageGroups
        ? ageGroups.includes(a.spec.ageGroup)
        : a.spec.ageGroup === 'adult' || a.spec.ageGroup === '15to18';
    });

  for (const plan of plans) {
    const author = w.members(plan.org)[0] as Actor;
    const created = w.t0 - plan.createdAgo;
    const opens = w.t0 - plan.opensAgo;
    const closes = w.t0 + plan.closesIn;
    const options = plan.body.options.map((o) => ({
      id: o[0],
      label: o[1],
      ...(o.length === 3 ? { amount: o[2] } : {}),
    }));
    const pollHash = await w.person(
      author.spec.slug,
      'poll',
      {
        title: plan.body.title,
        question: plan.body.question,
        kind: plan.body.kind,
        options,
        mode: plan.body.mode,
        eligibility: {
          minTier: plan.minTier,
          instances: plan.eligibleInstances,
          ...(plan.ageGroups ? { ageGroups: plan.ageGroups } : {}),
        },
        opensAt: new Date(opens).toISOString(),
        closesAt: new Date(closes).toISOString(),
        ...(plan.resultsAtClose ? { resultsAt: new Date(closes).toISOString() } : {}),
        ...(plan.respondByIn !== undefined
          ? { respondBy: new Date(w.t0 + plan.respondByIn).toISOString() }
          : {}),
      },
      { at: created, forOrg: plan.org, instance: plan.instance },
    );
    w.refs.set(`poll:${plan.key}`, pollHash);

    // Ballots and votes.
    const voters = w.rng.sample(eligible(plan.instance, plan.minTier, plan.ageGroups), plan.votes);
    const weights = options.map((_, i) => 1 + ((i * 7 + plan.key.length) % 4));
    const total = weights.reduce((a, b) => a + b, 0);
    for (const [n, voter] of voters.entries()) {
      const castAt = Math.min(
        opens + Math.round(w.rng.next() * (Math.min(closes, w.t0) - opens)),
        w.t0 - MIN,
      );
      await w.agent(
        'issuer',
        'ballotIssuance',
        { poll: pollHash, voter: voter.id },
        { at: castAt - 2 * MIN, instance: plan.instance },
      );
      const seed = createHash('sha256')
        .update(`beroun-demo/ballot/${plan.key}/${n}`)
        .digest('base64url');
      const signer = await signerFromSeed(seed);
      let roll = w.rng.next() * total;
      let choice = options[0] as (typeof options)[number];
      for (const [i, option] of options.entries()) {
        roll -= weights[i] as number;
        if (roll <= 0) {
          choice = option;
          break;
        }
      }
      const choices =
        plan.body.mode === 'multiple'
          ? w.rng.sample(options, w.rng.int(1, 3)).map((o) => ({ option: o.id }))
          : [{ option: choice.id }];
      const record = await createRecord(
        'vote',
        { poll: pollHash, choices, ballot: `demo-lístek-${seed.slice(0, 16)}` },
        { instance: plan.instance, author: signer.key, signer, now: new Date(castAt) },
      );
      await w.service.ingest(record, { internal: true });
      w.counts.set('vote', (w.counts.get('vote') ?? 0) + 1);
    }

    if (plan.commitment) {
      const hash = await w.person(
        author.spec.slug,
        'commitment',
        {
          subject: pollHash,
          text: plan.commitment.text,
          status: plan.commitment.status,
          ...(plan.commitment.dueIn
            ? { dueAt: new Date(w.t0 + plan.commitment.dueIn).toISOString() }
            : {}),
        },
        { at: w.t0 - 10 * DAY, forOrg: plan.org, instance: plan.instance },
      );
      w.refs.set(`commitment:${plan.key}`, hash);
    }
  }

  // Citizens' proposals with public signatures (never near 200: there are not that many fictional people).
  const proposers = w
    .writers('beroun')
    .filter((a) => a.spec.ageGroup === 'adult' && a.spec.tier !== 'anonymous');
  const signers = w.writers('beroun');
  for (const [i, proposal] of PROPOSALS.entries()) {
    const author = proposers[(i * 5 + 2) % proposers.length] as Actor;
    const at = w.agoBetween(3 * DAY, 20 * DAY);
    const hash = await w.person(
      author.spec.slug,
      'proposal',
      { title: proposal.title, text: proposal.text, ...(i === 0 ? { media: [w.image(0)] } : {}) },
      { at },
    );
    for (const person of w.rng
      .sample(signers, w.rng.int(3, 28))
      .filter((p) => p.spec.slug !== author.spec.slug)) {
      await w.person(
        person.spec.slug,
        'proposalSignature',
        { proposal: hash },
        { at: Math.min(at + w.rng.int(1, 200) * HOUR, w.t0 - MIN) },
      );
    }
    if (i === 0) {
      const org = 'odbor-spravy-majetku';
      const clerk = w.members(org)[0] as Actor;
      const answerAt = Math.min(at + 3 * DAY, w.t0 - MIN);
      await w.person(
        clerk.spec.slug,
        'answer',
        {
          subject: hash,
          text: 'Nápad se nám líbí. Pítko zařadíme do plánu na příští rok a zkusíme najít vhodné místo u rozcestí.',
          kind: 'answer',
        },
        { at: answerAt, forOrg: org },
      );
      await w.person(
        clerk.spec.slug,
        'commitment',
        {
          subject: hash,
          text: 'Pítko na Městské hoře bude do konce příštího léta.',
          status: 'planned',
          dueAt: new Date(w.t0 + 200 * DAY).toISOString(),
        },
        { at: answerAt + 5 * MIN, forOrg: org },
      );
    }
  }
}

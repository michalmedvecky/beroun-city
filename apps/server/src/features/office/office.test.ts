import { RecordError, RecordTypes } from '@beroun/records';
import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { memoryRecordsConfig } from '../../config.js';
import { grantTier, testInstitution, testPerson, testService } from '../../records/testing.js';
import { messagesRoutes, readMessagesConfig } from '../messages/index.js';
import { officeRoutes } from './index.js';

const DAY = 24 * 3600 * 1000;

async function setup() {
  const { service, clock } = await testService();
  const ctx = {
    config: { accessCode: 'x', port: 0, webDistDir: null, records: memoryRecordsConfig() },
    records: service,
  };
  const app = new Hono()
    .route('/api/messages', messagesRoutes(ctx))
    .route('/api/office', officeRoutes(ctx));
  const person = async (name: string, tier: 'visitor' | 'citizen' | null = 'citizen') => {
    const p = await testPerson(service, name);
    if (tier) await grantTier(service, p.identity, tier);
    return p;
  };
  const viewer = async (p: Awaited<ReturnType<typeof person>>) =>
    service.viewerFromCode((await p.auth()).slice('Signed '.length));
  const read = async (p: Awaited<ReturnType<typeof person>> | null, type: string) =>
    service.query({ types: [type] }, p ? await viewer(p) : null).items;
  return { service, clock, app, person, viewer, read };
}

type Env = Awaited<ReturnType<typeof setup>>;
type Person = Awaited<ReturnType<Env['person']>>;

async function say(env: Env, from: Person, to: string[], conversation: string, text: string) {
  return env.service.ingest(
    await from.sign(
      'messageEnvelope',
      { conversation, encoding: 'plain', payload: text },
      { visibility: 'private', audience: to },
    ),
  );
}

describe('private messages', () => {
  it('are read only by the two people, never by a third one or the public', async () => {
    const env = await setup();
    const [ann, bob, eve] = [
      await env.person('Ann'),
      await env.person('Bob'),
      await env.person('Eve'),
    ];
    await say(env, ann, [bob.identity], 'd-1', 'Ahoj Bobe');
    await say(env, bob, [ann.identity], 'd-1', 'Ahoj Anno');
    const type = RecordTypes.messageEnvelope.type;
    expect(await env.read(ann, type)).toHaveLength(2);
    expect(await env.read(bob, type)).toHaveLength(2);
    expect(await env.read(eve, type)).toHaveLength(0);
    expect(await env.read(null, type)).toHaveLength(0);
  });

  it('cannot be written into by somebody outside the conversation', async () => {
    const env = await setup();
    const [ann, bob, eve] = [
      await env.person('Ann'),
      await env.person('Bob'),
      await env.person('Eve'),
    ];
    await say(env, ann, [bob.identity], 'd-2', 'Soukromé');
    await expect(say(env, eve, [ann.identity], 'd-2', 'Vloupání')).rejects.toBeInstanceOf(
      RecordError,
    );
  });

  it('need a recipient and are not written by anonymous identities', async () => {
    const env = await setup();
    const ann = await env.person('Ann');
    const anon = await env.person('Anon', null);
    await expect(say(env, ann, [], 'd-3', 'Nikomu')).rejects.toBeInstanceOf(Error);
    await expect(say(env, anon, [ann.identity], 'd-4', 'Ahoj')).rejects.toThrow(/stupe|návštěvn/i);
  });

  it('vanish after 30 days (clock moved), and the time can be shortened for the demo', async () => {
    const env = await setup();
    const [ann, bob] = [await env.person('Ann'), await env.person('Bob')];
    await say(env, ann, [bob.identity], 'd-5', 'Zmizím');
    const type = RecordTypes.messageEnvelope.type;
    env.clock.advance(29 * DAY);
    expect(await env.read(bob, type)).toHaveLength(1);
    env.clock.advance(2 * DAY);
    expect(await env.read(bob, type)).toHaveLength(0);
    expect(readMessagesConfig({ MESSAGES_EXPIRY_SECONDS: '5' }).expirySeconds).toBe(5);
    expect(readMessagesConfig({ MESSAGES_EXPIRY_SECONDS: '99999999' }).expirySeconds).toBe(
      30 * 24 * 3600,
    );
    const res = await env.app.request('/api/messages/config');
    expect(((await res.json()) as { encryption: string }).encryption).toBe('none');
  });
});

describe('cases and the clerk workplace', () => {
  async function withOffice(env: Env) {
    const admin = await env.person('Správce');
    const clerk = await env.person('Úřednice');
    const successor = await env.person('Nový');
    const citizen = await env.person('Občan');
    const org = await testInstitution(env.service, admin.identity);
    const member = (who: Person, role: 'member' | 'removed') =>
      env.service.signAs(
        { instance: 'beroun' },
        'membership',
        { institution: org, member: who.identity, role },
        { instance: 'beroun', expiresAt: null },
      );
    await member(clerk, 'member');
    return { admin, clerk, successor, citizen, org, member };
  }

  it('a case is private, the clerk answers for the institution, closing is a new record', async () => {
    const env = await setup();
    const { clerk, citizen, org } = await withOffice(env);
    const opened = await env.service.ingest(
      await citizen.sign(
        'case',
        { institution: org, topic: 'Pergola', status: 'open' },
        { visibility: 'private', audience: [org] },
      ),
    );
    const conversation = `case:${opened.item.hash}`;
    await say(env, citizen, [org], conversation, 'Dobrý den');
    expect(await env.read(clerk, RecordTypes.case.type)).toHaveLength(1);
    expect(await env.read(await env.person('Cizí'), RecordTypes.case.type)).toHaveLength(0);

    await env.service.ingest(
      await clerk.sign(
        'messageEnvelope',
        { conversation, encoding: 'plain', payload: 'Podívám se' },
        { visibility: 'private', audience: [citizen.identity], actingFor: org },
      ),
    );
    const mine = await env.read(citizen, RecordTypes.messageEnvelope.type);
    expect(mine).toHaveLength(2);
    expect(mine.some((i) => i.record.actingFor === org)).toBe(true);

    const closed = await env.service.ingest(
      await clerk.sign(
        'case',
        { institution: org, topic: 'Pergola', status: 'closed', case: opened.item.hash },
        { visibility: 'private', audience: [citizen.identity], actingFor: org },
      ),
    );
    // Closed case: gone 30 days after closing.
    expect(Date.parse(closed.item.record.expiresAt as string) - env.service.now()).toBe(30 * DAY);
  });

  it('an outsider cannot change a case, and a case needs a real institution', async () => {
    const env = await setup();
    const { citizen, org } = await withOffice(env);
    const eve = await env.person('Eve');
    const opened = await env.service.ingest(
      await citizen.sign(
        'case',
        { institution: org, topic: 'Téma', status: 'open' },
        { visibility: 'private', audience: [org] },
      ),
    );
    await expect(
      env.service.ingest(
        await eve.sign(
          'case',
          { institution: org, topic: 'Téma', status: 'closed', case: opened.item.hash },
          { visibility: 'private', audience: [citizen.identity] },
        ),
      ),
    ).rejects.toBeInstanceOf(RecordError);
    await expect(
      env.service.ingest(
        await citizen.sign(
          'case',
          {
            institution: 'did:demo:org:00000000000000000000000000000000',
            topic: 'x',
            status: 'open',
          },
          { visibility: 'private', audience: ['did:demo:org:00000000000000000000000000000000'] },
        ),
      ),
    ).rejects.toBeInstanceOf(RecordError);
  });

  it('a removed clerk loses new messages, a new member sees cases in progress', async () => {
    const env = await setup();
    const { clerk, successor, citizen, org, member } = await withOffice(env);
    const opened = await env.service.ingest(
      await citizen.sign(
        'case',
        { institution: org, topic: 'Rozdělaný', status: 'open' },
        { visibility: 'private', audience: [org] },
      ),
    );
    const conversation = `case:${opened.item.hash}`;
    await say(env, citizen, [org], conversation, 'První');
    const type = RecordTypes.messageEnvelope.type;
    expect(await env.read(clerk, type)).toHaveLength(1);
    expect(await env.read(successor, type)).toHaveLength(0);

    await member(clerk, 'removed');
    await say(env, citizen, [org], conversation, 'Druhá, po výměně');
    expect(await env.read(clerk, type)).toHaveLength(0);
    expect(await env.read(clerk, RecordTypes.case.type)).toHaveLength(0);
    await expect(
      env.service.ingest(
        await clerk.sign(
          'messageEnvelope',
          { conversation, encoding: 'plain', payload: 'Ještě zkusím' },
          { visibility: 'private', audience: [citizen.identity], actingFor: org },
        ),
      ),
    ).rejects.toBeInstanceOf(RecordError);

    await member(successor, 'member');
    expect(await env.read(successor, type)).toHaveLength(2);
    expect(await env.read(successor, RecordTypes.case.type)).toHaveLength(1);
  });
});

describe('public questions', () => {
  it('are answered by the institution that was asked, and the speed is public', async () => {
    const env = await setup();
    const admin = await env.person('Správce');
    const clerk = await env.person('Úřednice');
    const asker = await env.person('Občan', 'visitor');
    const org = await testInstitution(env.service, admin.identity);
    await env.service.signAs(
      { instance: 'beroun' },
      'membership',
      { institution: org, member: clerk.identity, role: 'member' },
      { instance: 'beroun', expiresAt: null },
    );
    const other = await testInstitution(env.service, admin.identity, {
      name: 'Odbor financí',
      kind: 'department',
    });
    const q = await env.service.ingest(
      await asker.sign('question', { institution: org, title: 'Kdy?', text: 'Lávka?' }),
    );
    expect(await env.read(null, RecordTypes.question.type)).toHaveLength(1);
    env.clock.advance(3 * 3600 * 1000);
    await expect(
      env.service.ingest(
        await clerk.sign(
          'answer',
          { subject: q.item.hash, text: 'V březnu' },
          { actingFor: other },
        ),
      ),
    ).rejects.toBeInstanceOf(RecordError);
    await env.service.ingest(
      await clerk.sign('answer', { subject: q.item.hash, text: 'V březnu' }, { actingFor: org }),
    );
    const res = await env.app.request('/api/office/speed?instance=beroun');
    const speed = (await res.json()) as {
      departments: {
        institution: string;
        asked: number;
        answered: number;
        medianSeconds: number;
      }[];
    };
    const row = speed.departments.find((d) => d.institution === org);
    expect(row).toMatchObject({ asked: 1, answered: 1, medianSeconds: 3 * 3600 });
    expect(speed.departments.find((d) => d.institution === other)?.answered).toBe(0);
  });

  it('lists departments and founds the demo one when there is none', async () => {
    const env = await setup();
    const res = await env.app.request('/api/office/departments');
    const body = (await res.json()) as { departments: { name: string }[] };
    expect(body.departments.map((d) => d.name)).toContain('Odbor dopravy');
  });
});

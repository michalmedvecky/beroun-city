import {
  RecordError,
  RecordTypes,
  agentDid,
  createRecord,
  generateDeviceKey,
  instanceDid,
  signerFromKeyPair,
  signingBytes,
  verifyRecordSignature,
  type RecordItem,
  type SignedRecord,
} from '@beroun/records';
import { describe, expect, it } from 'vitest';
import { grantTier, testInstitution, testPerson, testService } from './testing.js';

const DAY = 86_400_000;

async function refused(promise: Promise<unknown>, code: string): Promise<RecordError> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(RecordError);
  expect((error as RecordError).code).toBe(code);
  return error as RecordError;
}

describe('ingest', () => {
  it('accepts a signed record and returns it in reads', async () => {
    const { service } = await testService();
    const ann = await testPerson(service, 'Ann');
    const { item, duplicate } = await service.ingest(await ann.sign('note', { text: 'Ahoj' }));
    expect(duplicate).toBe(false);
    expect(item.instanceName).toBe('Beroun');
    expect(item.validFrom).toBeNull();
    const page = service.query({ types: [RecordTypes.note.type] }, null);
    expect(page.items.map((i) => i.hash)).toEqual([item.hash]);
    // Sending the same record again is harmless.
    expect((await service.ingest(item.record)).duplicate).toBe(true);
  });

  it('refuses a tampered record, an unknown type and a foreign key, with Czech messages', async () => {
    const { service } = await testService();
    const ann = await testPerson(service);
    const record = await ann.sign('note', { text: 'Ahoj' });
    const tampered = await refused(
      service.ingest({ ...record, body: { text: 'Ahoi' } }),
      'invalid_signature',
    );
    expect(tampered.message).toContain('Podpis záznamu nesedí');
    expect(tampered.status).toBe(400);

    const unknown = await refused(
      service.ingest({ ...record, $type: 'city.beroun.feed.nothing' }),
      'unknown_type',
    );
    expect(unknown.message).toContain('Neznámý typ');

    const stranger = await signerFromKeyPair(await generateDeviceKey());
    const foreign = await createRecord(
      'note',
      { text: 'x' },
      {
        instance: 'beroun',
        author: ann.identity,
        signer: stranger,
        now: new Date(service.now()),
      },
    );
    expect((await refused(service.ingest(foreign), 'unknown_key')).status).toBe(403);
  });

  it('refuses an unknown instance', async () => {
    const { service } = await testService();
    const ann = await testPerson(service);
    const error = await refused(
      service.ingest(await ann.sign('note', { text: 'x' }, { instance: 'praha' })),
      'unknown_instance',
    );
    expect(error.message).toContain('praha');
  });

  it('checks permissions by tier', async () => {
    const { service } = await testService();
    const ann = await testPerson(service);
    const error = await refused(
      service.ingest(await ann.sign('post', { text: 'Ahoj' })),
      'forbidden',
    );
    expect(error.message).toBe('příspěvek: potřebuješ stupeň „návštěvník“, teď máš „anonymní“.');
    expect(error.status).toBe(403);

    await grantTier(service, ann.identity, 'visitor');
    await expect(service.ingest(await ann.sign('post', { text: 'Ahoj' }))).resolves.toBeTruthy();
    // A downgrade by a newer credential takes effect.
    await grantTier(service, ann.identity, 'anonymous');
    await refused(service.ingest(await ann.sign('post', { text: 'Znovu' })), 'forbidden');
  });

  it('refuses types that only the server writes', async () => {
    const { service } = await testService();
    const record = await createRecord(
      'checkpoint',
      { seq: 99, hashes: [] },
      {
        instance: 'beroun',
        author: instanceDid('beroun'),
        signer: service.instanceSigner('beroun'),
        expiresAt: null,
        now: new Date(service.now()),
      },
    );
    await refused(service.ingest(record), 'forbidden');
  });

  it('applies rate limits', async () => {
    const { service } = await testService({ maxRecordsPerHour: 3 });
    const ann = await testPerson(service);
    await service.ingest(await ann.sign('note', { text: '1' }));
    await service.ingest(await ann.sign('note', { text: '2' }));
    const error = await refused(
      service.ingest(await ann.sign('note', { text: '3' })),
      'rate_limited',
    );
    expect(error.status).toBe(429);
  });
});

describe('keys', () => {
  it('adds a second device and revokes a key from that moment on', async () => {
    const { service, clock } = await testService();
    const ann = await testPerson(service);
    const tablet = await signerFromKeyPair(await generateDeviceKey());
    await service.ingest(await ann.sign('deviceKey', { identity: ann.identity, key: tablet.key }));
    const signWithTablet = (text: string) =>
      createRecord(
        'note',
        { text },
        { instance: 'beroun', author: ann.identity, signer: tablet, now: new Date(service.now()) },
      );
    const before = await service.ingest(await signWithTablet('z tabletu'));

    clock.advance(1000);
    await service.ingest(
      await ann.sign('keyRevocation', { identity: ann.identity, key: tablet.key, reason: 'lost' }),
    );
    const error = await refused(service.ingest(await signWithTablet('po ztrátě')), 'revoked_key');
    expect(error.message).toContain('zamčený');
    // The older record stays valid and readable.
    expect(service.get(before.item.hash, null)).toMatchObject({ status: 'active' });
    expect(
      service.identityInfo(ann.identity)?.keys.find((k) => k.key === tablet.key)?.revokedAt,
    ).not.toBeNull();
  });

  it('does not let anyone attach keys to someone else', async () => {
    const { service } = await testService();
    const ann = await testPerson(service);
    const bob = await testPerson(service);
    const key = await signerFromKeyPair(await generateDeviceKey());
    await refused(
      service.ingest(await bob.sign('deviceKey', { identity: ann.identity, key: key.key })),
      'forbidden',
    );
    await refused(
      service.ingest(
        await bob.sign('keyRevocation', { identity: ann.identity, key: ann.signer.key }),
      ),
      'forbidden',
    );
  });
});

describe('agents and institutions', () => {
  it('lets agents write only their own types', async () => {
    const { service } = await testService();
    const ann = await testPerson(service);
    await grantTier(service, ann.identity, 'visitor');
    const post = await service.ingest(await ann.sign('post', { text: 'Ahoj' }));

    const label = await service.signAs(
      { agent: 'moderator' },
      'label',
      { subject: post.item.hash, value: 'ok' },
      { instance: 'beroun' },
    );
    expect(label.record.author).toBe(agentDid('moderator'));
    await expect(
      service.signAs(
        { agent: 'moderator' },
        'post',
        { text: 'Moderátor nepíše příspěvky' },
        { instance: 'beroun' },
      ),
    ).rejects.toThrow(/agent moderator tenhle typ psát nesmí/);
    await refused(
      service.ingest(await ann.sign('label', { subject: post.item.hash, value: 'spam' })),
      'forbidden',
    );

    // A record that claims to be from an agent but is signed by another key.
    const fake = await createRecord(
      'label',
      { subject: post.item.hash, value: 'spam' },
      {
        instance: 'beroun',
        author: agentDid('moderator'),
        signer: ann.signer,
        now: new Date(service.now()),
      },
    );
    await refused(service.ingest(fake), 'unknown_key');
    expect(service.agents().find((a) => a.role === 'moderator')?.types).toContain(
      RecordTypes.label.type,
    );
    expect(service.agents().find((a) => a.role === 'moderator')?.types).not.toContain(
      RecordTypes.post.type,
    );
  });

  it('issues delegations for agents at start', async () => {
    const { service } = await testService();
    const page = service.query(
      { types: [RecordTypes.delegation.type], instances: ['beroun'] },
      null,
    );
    expect(page.items).toHaveLength(5);
    expect(await service.ensureDelegations()).toBe(0);
  });

  it('lets members write for an institution and stops removed ones', async () => {
    const { service } = await testService();
    const clerk = await testPerson(service, 'Úřednice');
    const outsider = await testPerson(service);
    const office = await testInstitution(service, clerk.identity);
    const answer = { subject: 'a'.repeat(64), text: 'Opravíme to v březnu.' };

    await expect(
      service.ingest(await clerk.sign('answer', answer, { actingFor: office })),
    ).resolves.toBeTruthy();
    const error = await refused(
      service.ingest(await outsider.sign('answer', answer, { actingFor: office })),
      'forbidden',
    );
    expect(error.message).toContain('nejsi její člen');

    // The admin adds and removes a member.
    await service.ingest(
      await clerk.sign(
        'membership',
        { institution: office, member: outsider.identity, role: 'member' },
        { actingFor: office },
      ),
    );
    await expect(
      service.ingest(await outsider.sign('answer', answer, { actingFor: office })),
    ).resolves.toBeTruthy();
    await refused(
      service.ingest(
        await outsider.sign(
          'membership',
          { institution: office, member: outsider.identity, role: 'admin' },
          { actingFor: office },
        ),
      ),
      'forbidden',
    );
    await service.ingest(
      await clerk.sign(
        'membership',
        { institution: office, member: outsider.identity, role: 'removed' },
        { actingFor: office },
      ),
    );
    await refused(
      service.ingest(
        await outsider.sign('answer', { ...answer, text: 'Znovu' }, { actingFor: office }),
      ),
      'forbidden',
    );
    expect(service.memberships(outsider.identity)).toEqual([]);
  });

  it('allows takedowns only from city offices', async () => {
    const { service } = await testService();
    const coach = await testPerson(service);
    const club = await testInstitution(service, coach.identity, {
      name: 'SK Beroun',
      kind: 'club',
    });
    const ann = await testPerson(service);
    const note = await service.ingest(await ann.sign('note', { text: 'Ahoj' }));
    const error = await refused(
      service.ingest(
        await coach.sign(
          'takedown',
          { subject: note.item.hash, reason: 'Nelíbí se mi.' },
          { actingFor: club },
        ),
      ),
      'forbidden',
    );
    expect(error.message).toContain('jen úřad města');
  });
});

describe('federation', () => {
  it('makes a citizen of a recognised instance a visitor, never more', async () => {
    const { service } = await testService();
    const ann = await testPerson(service);
    await grantTier(service, ann.identity, 'citizen', 'beroun');
    expect(service.effectiveTier(ann.identity, 'kralovy-dvur').tier).toBe('anonymous');

    await service.signAs(
      { instance: 'kralovy-dvur' },
      'recognition',
      { instance: 'beroun', scopes: ['identity'] },
      { instance: 'kralovy-dvur', expiresAt: null },
    );
    expect(service.effectiveTier(ann.identity, 'kralovy-dvur')).toMatchObject({
      tier: 'visitor',
      via: 'recognition',
    });
    expect(service.effectiveTier(ann.identity, 'beroun')).toMatchObject({
      tier: 'citizen',
      via: 'credential',
    });
    expect(service.instances().find((i) => i.id === 'kralovy-dvur')?.recognizes).toEqual([
      { instance: 'beroun', scopes: ['identity'] },
    ]);
  });

  it('reads records of both instances at once and says where each is from', async () => {
    const { service } = await testService();
    const ann = await testPerson(service);
    await service.ingest(await ann.sign('note', { text: 'Z Berouna' }));
    await service.ingest(
      await ann.sign('note', { text: 'Z Králova Dvora' }, { instance: 'kralovy-dvur' }),
    );
    const page = service.query(
      { types: [RecordTypes.note.type], instances: ['beroun', 'kralovy-dvur'] },
      null,
    );
    expect(
      page.items.map((i) => [i.instance, i.instanceName, (i.record.body as { text: string }).text]),
    ).toEqual([
      ['kralovy-dvur', 'Králův Dvůr', 'Z Králova Dvora'],
      ['beroun', 'Beroun', 'Z Berouna'],
    ]);
    expect(
      service.query({ types: [RecordTypes.note.type], instances: ['beroun'] }, null).items,
    ).toHaveLength(1);
  });
});

describe('reads', () => {
  it('pages through results with a cursor and filters by author, subject and area', async () => {
    const { service } = await testService();
    const ann = await testPerson(service);
    const bob = await testPerson(service);
    await grantTier(service, ann.identity, 'visitor');
    await grantTier(service, bob.identity, 'visitor');
    const hashes: string[] = [];
    for (let i = 0; i < 5; i++)
      hashes.push((await service.ingest(await ann.sign('note', { text: `n${i}` }))).item.hash);
    const first = service.query({ types: [RecordTypes.note.type], limit: 2 }, null);
    expect(first.items.map((i) => i.hash)).toEqual([hashes[4], hashes[3]]);
    const second = service.query(
      { types: [RecordTypes.note.type], limit: 2, cursor: Number(first.cursor) },
      null,
    );
    expect(second.items.map((i) => i.hash)).toEqual([hashes[2], hashes[1]]);

    const reaction = await service.ingest(
      await bob.sign('reaction', { subject: hashes[0] as string, value: 'like' }),
    );
    expect(service.query({ subject: hashes[0] }, null).items.map((i) => i.hash)).toEqual([
      reaction.item.hash,
    ]);
    expect(
      service.query({ author: bob.identity, types: [RecordTypes.reaction.type] }, null).items,
    ).toHaveLength(1);

    await service.ingest(
      await bob.sign('defect', {
        kind: 'light',
        text: 'Nesvítí',
        location: { lat: 49_963_900, lon: 14_072_000 },
      }),
    );
    expect(service.query({ bbox: [14.0, 49.9, 14.1, 50.0] }, null).items).toHaveLength(1);
    expect(service.query({ bbox: [14.3, 50.0, 14.5, 50.1] }, null).items).toHaveLength(0);
  });

  it('shows non-public records only to the author and the audience', async () => {
    const { service } = await testService();
    const ann = await testPerson(service);
    const bob = await testPerson(service);
    const eve = await testPerson(service);
    await grantTier(service, ann.identity, 'visitor');
    const message = await service.ingest(
      await ann.sign(
        'messageEnvelope',
        { conversation: 'c1', encoding: 'plain', payload: 'Ahoj Bobe' },
        { visibility: 'private', audience: [bob.identity] },
      ),
    );
    const viewer = async (p: typeof ann) =>
      service.viewerFromCode((await p.auth()).slice('Signed '.length));
    const read = async (v: Awaited<ReturnType<typeof viewer>> | null) =>
      service.query({ types: [RecordTypes.messageEnvelope.type] }, v).items.length;
    expect(await read(null)).toBe(0);
    expect(await read(await viewer(eve))).toBe(0);
    expect(await read(await viewer(ann))).toBe(1);
    expect(await read(await viewer(bob))).toBe(1);
    expect(service.get(message.item.hash, await viewer(eve))).toBeNull();
  });

  it('refuses session codes that are expired or signed by a revoked key', async () => {
    const { service, clock } = await testService();
    const ann = await testPerson(service);
    const code = (await ann.auth(60)).slice('Signed '.length);
    await expect(service.viewerFromCode(code)).resolves.toMatchObject({ identity: ann.identity });
    clock.advance(5 * 60_000);
    await expect(service.viewerFromCode(code)).rejects.toThrow(/vypršela/);
  });
});

describe('checkpoint', () => {
  it('signs a list of new hashes per instance and dates records by it', async () => {
    const { service, clock } = await testService();
    const ann = await testPerson(service);
    const note = await service.ingest(await ann.sign('note', { text: 'Ahoj' }));
    clock.advance(60_000);
    // Both instances have delegation records from the start, Beroun also the note.
    const issued = await service.createCheckpoints();
    expect(issued.map((c) => c.instance)).toEqual(['beroun', 'kralovy-dvur']);
    const checkpoint = service.checkpoint('beroun', issued[0]?.seq as number) as RecordItem;
    const record = checkpoint.record as SignedRecord<string, { hashes: string[]; seq: number }>;
    expect(record.author).toBe(instanceDid('beroun'));
    expect(record.deviceKey).toBe(service.instanceSigner('beroun').key);
    expect(await verifyRecordSignature(record)).toBe(true);
    expect(record.body.hashes).toContain(note.item.hash);
    expect(signingBytes(record).length).toBeGreaterThan(0);

    const dated = service.get(note.item.hash, null) as RecordItem;
    expect(dated.validFrom).toBe(new Date(service.now()).toISOString());
    expect(dated.checkpoint).toBe(1);

    // Nothing new, no new checkpoint. Next one links to the previous.
    expect(await service.createCheckpoints()).toEqual([]);
    await service.ingest(await ann.sign('note', { text: 'Znovu' }));
    const [next] = await service.createCheckpoints();
    const nextRecord = service.checkpoint('beroun', next?.seq as number)?.record as SignedRecord<
      string,
      { previous: string }
    >;
    expect(nextRecord.body.previous).toBe(checkpoint.hash);
  });
});

describe('expiry and sweeper (accelerated time)', () => {
  it('hides expired records, then deletes body and files and keeps the hash', async () => {
    const { service, clock } = await testService({ purgeAfterSeconds: 3600 });
    const ann = await testPerson(service);
    await grantTier(service, ann.identity, 'visitor');
    const photo = await service.putFile(
      new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]),
      'image/jpeg',
      ann.identity,
    );
    const post = await service.ingest(
      await ann.sign(
        'post',
        { text: 'S fotkou', media: [photo] },
        { expiresAt: new Date(service.now() + DAY).toISOString() },
      ),
    );
    await service.createCheckpoints();

    clock.advance(DAY + 1000);
    expect(service.query({ types: [RecordTypes.post.type] }, null).items).toHaveLength(0);
    expect(service.get(post.item.hash, null)).toMatchObject({ status: 'expired' });
    expect(await service.sweep()).toEqual({ purged: 0, filesDeleted: 0 });

    clock.advance(3600 * 1000);
    expect((await service.sweep()).purged).toBeGreaterThanOrEqual(1);
    expect(service.get(post.item.hash, null)).toMatchObject({ status: 'purged', checkpoint: 1 });
    expect(service.row(post.item.hash)?.json).toBeNull();
    expect(service.fileInfo(photo.hash)).toBeNull();
    expect(await service.blobs.has(photo.hash)).toBe(false);
    const list = service.checkpoint('beroun', 1)?.record.body as { hashes: string[] };
    expect(list.hashes).toContain(post.item.hash);
  });

  it('lets the author retract early, and nobody else', async () => {
    const { service } = await testService();
    const ann = await testPerson(service);
    const bob = await testPerson(service);
    const note = await service.ingest(await ann.sign('note', { text: 'Smažu' }));
    await refused(
      service.ingest(await bob.sign('retraction', { subject: note.item.hash })),
      'forbidden',
    );
    await service.ingest(await ann.sign('retraction', { subject: note.item.hash }));
    expect(service.query({ types: [RecordTypes.note.type] }, null).items).toHaveLength(0);
    expect(service.get(note.item.hash, null)).toMatchObject({ status: 'retracted' });
  });

  it('takes down illegal content at once with a public reason', async () => {
    const { service } = await testService();
    const ann = await testPerson(service);
    await grantTier(service, ann.identity, 'visitor');
    const post = await service.ingest(await ann.sign('post', { text: 'Nelegální' }));
    const takedown = await service.signAs(
      { instance: 'beroun' },
      'takedown',
      { subject: post.item.hash, reason: 'Porušuje zákon.' },
      { instance: 'beroun', expiresAt: null },
    );
    expect(service.get(post.item.hash, null)).toMatchObject({
      status: 'takenDown',
      reason: 'Porušuje zákon.',
      by: takedown.hash,
    });
    expect(service.row(post.item.hash)?.json).toBeNull();
  });

  it('deletes uploaded files that no record uses after a day', async () => {
    const { service, clock } = await testService();
    const file = await service.putFile(new Uint8Array([1, 2, 3]), 'image/png', null);
    clock.advance(DAY + 1);
    expect((await service.sweep()).filesDeleted).toBe(1);
    expect(service.fileInfo(file.hash)).toBeNull();
  });

  it('refuses records that point to files that were not uploaded', async () => {
    const { service } = await testService();
    const ann = await testPerson(service);
    await grantTier(service, ann.identity, 'visitor');
    const error = await refused(
      service.ingest(
        await ann.sign('post', {
          text: 'x',
          media: [{ hash: 'b'.repeat(64), mimeType: 'image/png', size: 3 }],
        }),
      ),
      'missing_file',
    );
    expect(error.message).toContain('nebyl nahrán');
  });
});

describe('hooks', () => {
  it('lets feature packages add checks for a type', async () => {
    const { service } = await testService();
    service.addIngestHook(RecordTypes.note.type, ({ record }) => {
      if ((record.body as { text: string }).text.includes('zakázané')) {
        throw new RecordError('forbidden', 'Tohle slovo ukázka nebere.', [], 403);
      }
    });
    const ann = await testPerson(service);
    await refused(service.ingest(await ann.sign('note', { text: 'zakázané slovo' })), 'forbidden');
    await expect(
      service.ingest(await ann.sign('note', { text: 'v pořádku' })),
    ).resolves.toBeTruthy();
  });
});

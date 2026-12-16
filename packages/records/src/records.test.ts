import { readFileSync } from 'node:fs';
import { Lexicons, type LexiconDoc } from '@atproto/lexicon';
import { describe, expect, it } from 'vitest';
import type { CodeError } from './index.js';
import {
  RecordError,
  RecordTypes,
  agentDid,
  allLexicons,
  allRecordTypes,
  authorKind,
  canonicalize,
  checkRecord,
  createRecord,
  createSignedCode,
  didKeyToPublicKey,
  fromBase64Url,
  generateDeviceKey,
  generateSeed,
  identityIdForKey,
  instanceDid,
  isCoarseArea,
  publicKeyToDidKey,
  recordHash,
  signerFromKeyPair,
  signerFromSeed,
  toBase64Url,
  toCoarseArea,
  toPoint,
  validate,
  verifyRecordSignature,
  verifySignedCode,
  type SignedRecord,
} from './index.js';
import { fromBase58, toBase58 } from './encoding.js';
import { renderOverview } from './overview.js';

async function person() {
  const signer = await signerFromKeyPair(await generateDeviceKey());
  return { signer, identity: await identityIdForKey(signer.key) };
}

async function expectRecordError(promise: Promise<unknown>, code: string) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(RecordError);
  expect((error as RecordError).code).toBe(code);
  return error as RecordError;
}

describe('canonical form', () => {
  it('sorts keys and drops whitespace', () => {
    expect(canonicalize({ b: 1, a: [true, null, 'x'], c: { z: 'ž', y: -0 } })).toBe(
      '{"a":[true,null,"x"],"b":1,"c":{"y":0,"z":"ž"}}',
    );
  });

  it('is the same for objects that differ only in key order', () => {
    expect(canonicalize({ a: 1, b: { c: 2, d: 3 } })).toBe(
      canonicalize({ b: { d: 3, c: 2 }, a: 1 }),
    );
  });

  it('refuses floats, undefined and non-plain values', () => {
    expect(() => canonicalize({ a: 1.5 })).toThrow(/celá/);
    expect(() => canonicalize({ a: undefined })).toThrow(/undefined/);
    expect(() => canonicalize({ a: new Date() })).toThrow(/obyčejné/);
    expect(() => canonicalize({ a: Number.NaN })).toThrow();
  });
});

describe('encodings and keys', () => {
  it('round-trips base64url and base58', () => {
    const bytes = new Uint8Array([0, 0, 1, 2, 250, 255, 7]);
    expect(fromBase64Url(toBase64Url(bytes))).toEqual(bytes);
    expect(fromBase58(toBase58(bytes))).toEqual(bytes);
  });

  it('makes did:key in the standard form', async () => {
    const { signer } = await person();
    expect(signer.key).toMatch(/^did:key:z6Mk/);
    expect(publicKeyToDidKey(didKeyToPublicKey(signer.key))).toBe(signer.key);
  });

  it('creates non-extractable device keys', async () => {
    const pair = await generateDeviceKey();
    expect(pair.privateKey.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('pkcs8', pair.privateKey)).rejects.toThrow();
  });

  it('derives the same key from the same seed', async () => {
    const seed = generateSeed();
    const a = await signerFromSeed(seed);
    const b = await signerFromSeed(seed);
    expect(a.key).toBe(b.key);
  });
});

describe('signing and verification', () => {
  it('signs a record that verifies and checks', async () => {
    const { signer, identity } = await person();
    const record = await createRecord(
      'note',
      { text: 'Ahoj' },
      { instance: 'beroun', author: identity, signer },
    );
    expect(await verifyRecordSignature(record)).toBe(true);
    const { definition } = await checkRecord(record);
    expect(definition.type).toBe('city.beroun.demo.note');
    expect(record.expiresAt).not.toBeNull();
  });

  it('rejects any change after signing', async () => {
    const { signer, identity } = await person();
    const record = await createRecord(
      'note',
      { text: 'Ahoj' },
      { instance: 'beroun', author: identity, signer },
    );
    for (const tampered of [
      { ...record, body: { text: 'Ahoi' } },
      { ...record, instance: 'kralovy-dvur' },
      { ...record, expiresAt: new Date(Date.now() + 3_600_000).toISOString() },
      { ...record, author: 'did:demo:00000000000000000000000000000000' },
    ]) {
      expect(await verifyRecordSignature(tampered)).toBe(false);
      const error = await expectRecordError(checkRecord(tampered), 'invalid_signature');
      expect(error.message).toMatch(/Podpis/);
    }
  });

  it('rejects a signature by another key', async () => {
    const a = await person();
    const b = await person();
    const record = await createRecord(
      'note',
      { text: 'Ahoj' },
      { instance: 'beroun', author: a.identity, signer: a.signer },
    );
    const forged: SignedRecord = { ...record, deviceKey: b.signer.key };
    await expectRecordError(checkRecord(forged), 'invalid_signature');
  });

  it('gives the same hash for the same record and a different one after a change', async () => {
    const { signer, identity } = await person();
    const record = await createRecord(
      'note',
      { text: 'Ahoj' },
      { instance: 'beroun', author: identity, signer },
    );
    const { sig, body, ...rest } = record;
    const reordered = JSON.parse(JSON.stringify({ sig, body, ...rest })) as SignedRecord;
    expect(await recordHash(reordered)).toBe(await recordHash(record));
    expect(
      await recordHash({
        ...record,
        sig: record.sig.replace(/^./, record.sig[0] === 'A' ? 'B' : 'A'),
      }),
    ).not.toBe(await recordHash(record));
  });
});

describe('schemas', () => {
  it('every example body is valid and every type is reverse-domain named', () => {
    for (const definition of allRecordTypes()) {
      expect(definition.type).toMatch(/^city\.beroun\.[a-z]+\.[a-zA-Z]+$/);
      const result = validate(definition.body, definition.example, 'body');
      expect(result.issues, definition.type).toEqual([]);
      if (definition.check) {
        expect(
          definition.check({ body: definition.example, visibility: definition.visibility[0] }),
          definition.type,
        ).toEqual([]);
      }
    }
  });

  it('refuses an unknown type', async () => {
    const { signer, identity } = await person();
    const record = await createRecord(
      'note',
      { text: 'Ahoj' },
      { instance: 'beroun', author: identity, signer },
    );
    const error = await expectRecordError(
      checkRecord({ ...record, $type: 'city.beroun.demo.nothing' }),
      'unknown_type',
    );
    expect(error.message).toContain('Neznámý typ');
  });

  it('reports schema problems with paths in Czech', async () => {
    const { signer, identity } = await person();
    const record = await createRecord(
      'post',
      { text: 'x'.repeat(3001), extra: 1 } as unknown as { text: string },
      { instance: 'beroun', author: identity, signer },
    );
    const error = await expectRecordError(checkRecord(record), 'invalid_schema');
    expect(error.issues).toEqual(
      expect.arrayContaining([
        { path: 'body.text', message: 'je moc dlouhé (nejvýš 3000 znaků)' },
        { path: 'body.extra', message: 'tohle pole schéma nezná' },
      ]),
    );
  });

  it('collects media references', async () => {
    const { signer, identity } = await person();
    const media = { hash: 'a'.repeat(64), mimeType: 'image/jpeg', size: 10 };
    const record = await createRecord(
      'post',
      { text: 'Foto', media: [media] },
      { instance: 'beroun', author: identity, signer },
    );
    expect((await checkRecord(record)).media).toEqual([media]);
  });

  it('enforces visibility, expiry limits and archive rules', async () => {
    const { signer, identity } = await person();
    const base = { instance: 'beroun', author: identity, signer };
    await expectRecordError(
      checkRecord(await createRecord('note', { text: 'a' }, { ...base, visibility: 'private' })),
      'invalid_schema',
    );
    await expectRecordError(
      checkRecord(await createRecord('note', { text: 'a' }, { ...base, expiresAt: null })),
      'invalid_schema',
    );
    const tooLong = new Date(Date.now() + 3 * 86_400_000).toISOString();
    await expectRecordError(
      checkRecord(await createRecord('note', { text: 'a' }, { ...base, expiresAt: tooLong })),
      'invalid_schema',
    );
    const past = new Date(Date.now() - 1000).toISOString();
    await expectRecordError(
      checkRecord(
        await createRecord(
          'note',
          { text: 'a' },
          { ...base, now: new Date(Date.now() - 60_000), expiresAt: past },
        ),
      ),
      'expired',
    );
    // A post of the city may be archived without expiry.
    const city = await signerFromSeed(generateSeed());
    const archived = await createRecord(
      'post',
      { text: 'Radnice' },
      { instance: 'beroun', author: instanceDid('beroun'), signer: city, expiresAt: null },
    );
    expect(authorKind(archived)).toBe('instance');
    await expect(checkRecord(archived)).resolves.toBeTruthy();
    // A person's post may not.
    await expectRecordError(
      checkRecord(await createRecord('post', { text: 'a' }, { ...base, expiresAt: null })),
      'invalid_schema',
    );
  });

  it('refuses records created in the future', async () => {
    const { signer, identity } = await person();
    const record = await createRecord(
      'note',
      { text: 'a' },
      {
        instance: 'beroun',
        author: identity,
        signer,
        now: new Date(Date.now() + 3_600_000),
      },
    );
    const error = await expectRecordError(checkRecord(record), 'malformed');
    expect(error.message).toContain('budoucnosti');
  });

  it('does not let an unencrypted message claim to be encrypted', async () => {
    const { signer, identity } = await person();
    const record = await createRecord(
      'messageEnvelope',
      { conversation: 'c1', encoding: 'plain', payload: 'ahoj' },
      {
        instance: 'beroun',
        author: identity,
        signer,
        visibility: 'encrypted',
        audience: [identity],
      },
    );
    const error = await expectRecordError(checkRecord(record), 'invalid_schema');
    expect(error.issues[0]?.message).toContain('nesmí tvrdit');
  });

  it('keeps public offers coarse', async () => {
    const exact = toPoint(49.9639, 14.072);
    expect(isCoarseArea(exact)).toBe(false);
    expect(isCoarseArea(toCoarseArea(exact))).toBe(true);
    expect(
      RecordTypes.offer.check?.({
        body: { ...RecordTypes.offer.example, area: exact },
        visibility: 'public',
      }),
    ).toHaveLength(1);
  });

  it('classifies authors', () => {
    const base = {
      instance: 'beroun',
      deviceKey: 'did:key:z6Mkef5NMsdout7Ghx81E33anCd2oKmF1VxSht47S1Sd3FPJ' as const,
    };
    expect(authorKind({ ...base, author: instanceDid('beroun') })).toBe('instance');
    expect(authorKind({ ...base, author: agentDid('moderator') })).toBe('agent');
    expect(authorKind({ ...base, author: base.deviceKey })).toBe('selfKey');
    expect(authorKind({ ...base, author: 'did:demo:x', actingFor: 'did:demo:org:y' })).toBe(
      'institution',
    );
    expect(authorKind({ ...base, author: 'did:demo:x' })).toBe('person');
  });
});

describe('lexicon export', () => {
  it('produces valid AT Protocol lexicons that accept the examples', async () => {
    const lexicons = new Lexicons(allLexicons() as unknown as LexiconDoc[]);
    const city = await signerFromSeed(generateSeed());
    for (const definition of allRecordTypes()) {
      const record = {
        $type: definition.type,
        instance: 'beroun',
        author: instanceDid('beroun'),
        deviceKey: city.key,
        createdAt: new Date().toISOString(),
        expiresAt: null,
        visibility: definition.visibility[0],
        body: definition.example,
        sig: 'x',
      };
      expect(
        () => lexicons.assertValidRecord(definition.type, record),
        definition.type,
      ).not.toThrow();
    }
    // The validator really checks: a wrong body fails there too.
    expect(() =>
      lexicons.assertValidRecord('city.beroun.demo.note', {
        $type: 'city.beroun.demo.note',
        instance: 'beroun',
        author: instanceDid('beroun'),
        deviceKey: city.key,
        createdAt: new Date().toISOString(),
        expiresAt: null,
        visibility: 'public',
        body: { text: 42 },
        sig: 'x',
      }),
    ).toThrow();
  });
});

describe('signed codes', () => {
  it('verifies a fresh code and says why others are refused', async () => {
    const { signer } = await person();
    const other = await person();
    const code = await createSignedCode('friend', { identity: 'did:demo:a' }, signer, {
      ttlSeconds: 60,
    });
    const ok = await verifySignedCode<{ identity: string }>(code, {
      kind: 'friend',
      trustedKeys: [signer.key],
    });
    expect(ok.data.identity).toBe('did:demo:a');

    const reasons = async (c: string, options = {}) =>
      verifySignedCode(c, options).then(
        () => 'ok',
        (e: CodeError) => e.reason,
      );
    const [payload, sig, key] = code.split('.');
    const forgedPayload = toBase64Url(
      new TextEncoder().encode(
        JSON.stringify({ kind: 'friend', data: { identity: 'did:demo:b' } }),
      ),
    );
    expect(await reasons(`${forgedPayload}.${sig}.${key}`)).toBe('malformed');
    expect(await reasons(`${payload}.${sig}.${other.signer.key}`)).toBe('bad_signature');
    expect(await reasons(code, { kind: 'parking' })).toBe('wrong_kind');
    expect(await reasons(code, { trustedKeys: [other.signer.key] })).toBe('untrusted_key');
    expect(await reasons(code, { now: Date.now() + 10 * 60_000 })).toBe('expired');
    expect(await reasons('nonsense')).toBe('malformed');
  });
});

describe('TYPES.md', () => {
  it('is up to date with the definitions (run pnpm --filter @beroun/records overview)', () => {
    const file = readFileSync(new URL('../TYPES.md', import.meta.url), 'utf8');
    expect(file).toBe(renderOverview());
  });
});

/**
 * Recovery after a lost phone. The new device makes a new key and shows a
 * signed code. Someone confirms it: the bank (pretended), an official, the
 * parent, or three friends after a waiting period. The instance then signs the
 * new key into the identity and locks the old keys ("neplatí od okamžiku T").
 *
 * The process (who confirmed, how long to wait) lives in the memory of the
 * server and is lost on restart. The result is real records.
 */
import { CodeError, sha256Hex, verifySignedCode, RecordError } from '@beroun/records';
import type { Hono } from 'hono';
import type { ServerContext } from '../registry.js';
import { CODE_KINDS, type RecoveryCodeData } from './codes.js';
import { bad, forbidden, jsonBody, newApi, requireViewer, str } from './http.js';
import { guardianOf, friendsOf, isOfficial, latestCredential } from './state.js';

export type RecoveryMethod = 'bank' | 'office' | 'parent' | 'friends';
export type RecoveryStatus = 'waiting_helper' | 'waiting_period' | 'ready' | 'stopped' | 'done';

export const FRIENDS_NEEDED = 3;
const REQUEST_LIFETIME_MS = 24 * 3600 * 1000;

interface Request {
  id: string;
  identity: string;
  instance: string;
  newKey: string;
  label: string;
  method: RecoveryMethod;
  status: RecoveryStatus;
  createdAt: number;
  attestations: Set<string>;
  waitUntil: number | null;
}

function isMethod(value: unknown): value is RecoveryMethod {
  return value === 'bank' || value === 'office' || value === 'parent' || value === 'friends';
}

export function recoveryRoutes(
  ctx: ServerContext,
  config: { waitSeconds: number; allowSkip: boolean },
): Hono {
  const api = newApi();
  const { records } = ctx;
  const requests = new Map<string, Request>();

  function expire() {
    const now = records.now();
    for (const [id, request] of requests) {
      if (now - request.createdAt > REQUEST_LIFETIME_MS) requests.delete(id);
    }
  }

  function advance(request: Request) {
    if (
      request.status === 'waiting_period' &&
      request.waitUntil !== null &&
      records.now() >= request.waitUntil
    ) {
      request.status = 'ready';
    }
  }

  function view(request: Request) {
    advance(request);
    return {
      id: request.id,
      identity: request.identity,
      method: request.method,
      status: request.status,
      attestations: request.attestations.size,
      needed: request.method === 'friends' ? FRIENDS_NEEDED : 1,
      waitUntil: request.waitUntil === null ? null : new Date(request.waitUntil).toISOString(),
      canSkipWait: config.allowSkip,
      createdAt: new Date(request.createdAt).toISOString(),
    };
  }

  /** Verifies a recovery code. The key that signed it is new, so it is not in the key table yet. */
  async function readCode(code: string) {
    let verified;
    try {
      verified = await verifySignedCode<RecoveryCodeData>(code, {
        kind: CODE_KINDS.recovery,
        now: records.now(),
      });
    } catch (error) {
      if (error instanceof CodeError) throw forbidden(error.message);
      throw error;
    }
    const { identity, instance } = verified.data ?? ({} as Partial<RecoveryCodeData>);
    if (typeof identity !== 'string' || typeof instance !== 'string')
      throw bad('Kód obnovy je neúplný.');
    if (!records.config.instances.some((i) => i.id === instance)) {
      throw new RecordError('unknown_instance', `Neznámá instance: ${instance}.`);
    }
    return {
      key: verified.key,
      identity,
      instance,
      label: verified.data.label ?? 'obnovené zařízení',
    };
  }

  async function requestIdFor(newKey: string, identity: string): Promise<string> {
    return (await sha256Hex(`${newKey}|${identity}`)).slice(0, 24);
  }

  async function lookup(code: string): Promise<Request> {
    expire();
    const { key, identity } = await readCode(code);
    const request = requests.get(await requestIdFor(key, identity));
    if (!request) throw new RecordError('malformed', 'Obnovu jsi ještě nezačal.', [], 404);
    return request;
  }

  async function apply(request: Request) {
    const { identity, instance, newKey } = request;
    const oldKeys = (records.identityInfo(identity)?.keys ?? []).filter(
      (k) => k.revokedAt === null,
    );
    await records.signAs(
      { instance },
      'deviceKey',
      { identity, key: newKey, label: request.label.slice(0, 60) },
      { instance, expiresAt: null },
    );
    // From this moment the old keys do not count; older records stay valid.
    for (const old of oldKeys) {
      await records.signAs(
        { instance },
        'keyRevocation',
        { identity, key: old.key, reason: 'lost' },
        { instance, expiresAt: null },
      );
    }
    request.status = 'done';
    return { identity, revoked: oldKeys.length };
  }

  api.post('/recovery', async (c) => {
    const body = await jsonBody(c);
    const { key, identity, instance, label } = await readCode(str(body, 'code'));
    const method = body.method;
    if (!isMethod(method)) throw bad('Vyber způsob obnovy.');
    if (records.keyRow(key)) {
      throw forbidden('Tenhle klíč už k nějaké identitě patří. Obnova potřebuje nový klíč.');
    }
    if (!records.identityExists(identity)) throw forbidden('Tuhle identitu server nezná.');
    const credential = latestCredential(records, identity, instance);
    if ((method === 'bank' || method === 'office') && !credential) {
      throw forbidden('Banka ani úřad tě nepoznají: identita nikdy nebyla ověřená. Zkus kámoše.');
    }
    if (method === 'parent' && !credential?.guardian) {
      throw forbidden('Tohle není dětský účet, rodič ho potvrdit nemůže.');
    }
    if (method === 'friends' && friendsOf(records, identity).length < FRIENDS_NEEDED) {
      throw forbidden(`K obnově přes kámoše potřebuješ aspoň ${FRIENDS_NEEDED} potvrzené kámoše.`);
    }
    expire();
    const request: Request = {
      id: await requestIdFor(key, identity),
      identity,
      instance,
      newKey: key,
      label,
      method,
      status: method === 'bank' ? 'ready' : 'waiting_helper',
      createdAt: records.now(),
      attestations: new Set(),
      waitUntil: null,
    };
    requests.set(request.id, request);
    return c.json(view(request), 201);
  });

  api.post('/recovery/status', async (c) => {
    const body = await jsonBody(c);
    return c.json(view(await lookup(str(body, 'code'))));
  });

  /** The helper confirms the code of the new device. What counts depends on the method. */
  api.post('/recovery/confirm', async (c) => {
    const viewer = await requireViewer(c, records);
    const body = await jsonBody(c);
    const request = await lookup(str(body, 'code'));
    advance(request);
    if (request.status === 'stopped') throw forbidden('Obnovu zastavilo původní zařízení.');
    if (request.status !== 'waiting_helper') throw forbidden('Tahle obnova už nikoho nepotřebuje.');
    if (viewer.identity === request.identity) throw forbidden('Sám sebe potvrdit nemůžeš.');
    switch (request.method) {
      case 'office':
        if (!isOfficial(records, viewer.identity, request.instance)) {
          throw forbidden('Obnovu na přepážce potvrdí jen člen úřadu téhle instance.');
        }
        request.status = 'ready';
        break;
      case 'parent':
        if (guardianOf(records, request.identity, request.instance) !== viewer.identity) {
          throw forbidden('Tohle dítě nepatří k tvému účtu.');
        }
        request.status = 'ready';
        break;
      case 'friends':
        if (!friendsOf(records, request.identity).includes(viewer.identity)) {
          throw forbidden('Potvrdit smí jen kámoš, který je s tebou propojený oběma směry.');
        }
        request.attestations.add(viewer.identity);
        if (request.attestations.size >= FRIENDS_NEEDED) {
          request.status = 'waiting_period';
          request.waitUntil = records.now() + config.waitSeconds * 1000;
        }
        break;
      default:
        throw forbidden('Tahle obnova se nepotvrzuje člověkem.');
    }
    return c.json(view(request));
  });

  api.post('/recovery/finish', async (c) => {
    const body = await jsonBody(c);
    const request = await lookup(str(body, 'code'));
    advance(request);
    if (request.status === 'stopped') throw forbidden('Obnovu zastavilo původní zařízení.');
    if (request.status === 'waiting_period' && body.skipWait === true && config.allowSkip) {
      request.status = 'ready';
    }
    if (request.status !== 'ready') throw forbidden('Obnova ještě není potvrzená.');
    const result = await apply(request);
    return c.json(result);
  });

  /** The original device stops a recovery that somebody started. */
  api.post('/recovery/stop', async (c) => {
    const viewer = await requireViewer(c, records);
    expire();
    let stopped = 0;
    for (const request of requests.values()) {
      if (request.identity === viewer.identity && request.status !== 'done') {
        request.status = 'stopped';
        stopped++;
      }
    }
    return c.json({ stopped });
  });

  /** Recoveries of my identity that wait now. The old device shows them with a Stop button. */
  api.get('/recovery/pending', async (c) => {
    const viewer = await requireViewer(c, records);
    expire();
    return c.json({
      requests: [...requests.values()]
        .filter(
          (r) => r.identity === viewer.identity && r.status !== 'done' && r.status !== 'stopped',
        )
        .map(view),
    });
  });

  return api;
}

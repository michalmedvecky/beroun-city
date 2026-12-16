/**
 * Personas, institutions, friends and small lookups.
 */
import {
  institutionIdForHash,
  isInstitutionId,
  RecordError,
  RecordTypes,
  tierAtLeast,
  type BodyOf,
} from '@beroun/records';
import type { Hono } from 'hono';
import type { ServerContext } from '../registry.js';
import { bad, forbidden, jsonBody, newApi, optStr, requireViewer, str } from './http.js';
import {
  ensureCredential,
  ensureMember,
  findOrFoundInstitution,
  requireTierAtLeast,
} from './issue.js';
import { personaById } from './personas.js';
import {
  childrenOf,
  effectiveFriends,
  friendsOf,
  guardianSettingsOf,
  institutionsOf,
  membersOf,
  nicknameOf,
} from './state.js';

const HOME = 'beroun';

export function directoryRoutes(ctx: ServerContext): Hono {
  const api = newApi();
  const { records } = ctx;

  /** The identity behind a device key. A new device waits for this after linking or recovery. */
  api.get('/by-key/:key', (c) => {
    const key = records.keyRow(c.req.param('key'));
    if (!key)
      return c.json(
        { error: 'not_found', message: 'Tenhle klíč zatím k žádné identitě nepatří.' },
        404,
      );
    return c.json({ identity: key.identity, revoked: key.revoked_at !== null });
  });

  /**
   * Finds identities by nickname (public profile), for recovery on a new device.
   * The bank would find the person by the fingerprint; the demo asks for the nickname.
   */
  api.get('/lookup', (c) => {
    const nickname = (c.req.query('nickname') ?? '').trim().toLowerCase();
    if (nickname.length < 2) throw bad('Napiš aspoň dvě písmena přezdívky.');
    const rows = records.db.all<{ author: string }>(
      `SELECT DISTINCT author FROM records WHERE type = :type AND status = 'active' AND json IS NOT NULL
         AND lower(json_extract(json, '$.body.nickname')) LIKE :like LIMIT 20`,
      { type: RecordTypes.identity.type, like: `%${nickname.replace(/[%_]/g, '')}%` },
    );
    return c.json({
      identities: rows.map((row) => ({
        identity: row.author,
        nickname: nicknameOf(records, row.author),
        tier: records.effectiveTier(row.author, HOME).tier,
      })),
    });
  });

  /** The device was used now. Anonymous identities that stay unused expire. */
  api.post('/seen', async (c) => {
    const viewer = await requireViewer(c, records);
    touchIdentity(ctx, viewer.identity);
    return c.json({ ok: true });
  });

  /**
   * A character from the role switcher takes its tier and membership.
   * The demo gives it on request: this is the pretended verification of the characters.
   */
  api.post('/personas/setup', async (c) => {
    const viewer = await requireViewer(c, records);
    const body = await jsonBody(c);
    const persona = personaById(str(body, 'persona'));
    if (!persona) throw bad('Tuhle postavu neznám.');
    const instance = HOME;
    let guardian: string | undefined;
    if (persona.guardianPersona) {
      guardian = optStr(body, 'guardian');
      if (!guardian || guardian === viewer.identity) {
        throw bad('Dětská postava potřebuje rodiče.');
      }
      if (!tierAtLeast(records.effectiveTier(guardian, instance).tier, 'resident')) {
        throw forbidden('Rodič postavy musí být ověřený.');
      }
    }
    await ensureCredential(records, {
      instance,
      subject: viewer.identity,
      tier: persona.tier,
      ageGroup: persona.ageGroup,
      guardian,
      method: persona.method,
    });
    if (persona.institution) {
      const institution = await findOrFoundInstitution(records, instance, persona.institution.body);
      // A character that the admin of the institution removed stays removed (package 07: swapping a clerk).
      if (records.memberRole(institution.id, viewer.identity) !== 'removed') {
        await ensureMember(
          records,
          instance,
          institution.id,
          viewer.identity,
          persona.institution.role,
          persona.institution.title,
        );
      }
    }
    return c.json({ identity: viewer.identity, tier: persona.tier });
  });

  /** Friends of an identity (both wrote the record), after the parent's approval for children. */
  api.get('/friends/:identity', (c) => {
    const identity = c.req.param('identity');
    return c.json({
      friends: effectiveFriends(records, identity).map((friend) => ({
        identity: friend,
        nickname: nicknameOf(records, friend),
      })),
      pending: friendsOf(records, identity).length - effectiveFriends(records, identity).length,
    });
  });

  /** Children of a parent with their settings. Only the parent sees it. */
  api.get('/children', async (c) => {
    const viewer = await requireViewer(c, records);
    const instance = c.req.query('instance') ?? HOME;
    return c.json({
      children: childrenOf(records, viewer.identity, instance).map((child) => ({
        identity: child,
        nickname: nicknameOf(records, child),
        settings: guardianSettingsOf(records, child),
        friends: friendsOf(records, child).map((friend) => ({
          identity: friend,
          nickname: nicknameOf(records, friend),
        })),
      })),
    });
  });

  api.get('/institutions', async (c) => {
    const instance = c.req.query('instance') ?? HOME;
    return c.json({
      institutions: institutionsOf(records, instance).map((institution) => ({
        id: institution.id,
        name: institution.body.name,
        kind: institution.body.kind,
        description: institution.body.description ?? null,
        members: membersOf(records, institution.id).length,
      })),
    });
  });

  api.get('/institutions/:id', (c) => {
    const id = c.req.param('id');
    if (!isInstitutionId(id)) throw bad('Tohle není číslo instituce.');
    const row = records.institution(id);
    if (!row) return c.json({ error: 'not_found', message: 'Instituce tu není.' }, 404);
    const found = institutionsOf(records, row.instance).find((i) => i.id === id);
    return c.json({
      id,
      instance: row.instance,
      name: found?.body.name ?? '',
      kind: found?.body.kind ?? 'other',
      description: found?.body.description ?? null,
      members: membersOf(records, id).map((member) => ({
        ...member,
        nickname: nicknameOf(records, member.identity),
      })),
    });
  });

  /**
   * Founds an institution with the key of the instance and makes the caller its admin.
   * In production the city would found the institution after checking the request;
   * the demo lets any verified person do it.
   */
  api.post('/institutions', async (c) => {
    const viewer = await requireViewer(c, records);
    const body = await jsonBody(c);
    const instance = str(body, 'instance');
    if (!records.config.instances.some((i) => i.id === instance)) {
      throw new RecordError('unknown_instance', `Neznámá instance: ${instance}.`);
    }
    requireTierAtLeast(records, viewer.identity, instance, 'visitor', 'Založit instituci');
    const candidate: BodyOf<'institution'> = {
      name: str(body, 'name').slice(0, 200),
      kind: (optStr(body, 'kind') ?? 'other') as BodyOf<'institution'>['kind'],
      ...(optStr(body, 'description')
        ? { description: optStr(body, 'description') as string }
        : {}),
    };
    if (institutionsOf(records, instance).some((i) => i.body.name === candidate.name)) {
      throw forbidden('Instituce s tímhle názvem už existuje.');
    }
    const founded = await records.signAs({ instance }, 'institution', candidate, {
      instance,
      expiresAt: null,
    });
    const id = institutionIdForHash(founded.hash);
    await ensureMember(records, instance, id, viewer.identity, 'admin', 'zakladatel');
    return c.json({ id }, 201);
  });

  return api;
}

/** Remembers when an identity was last used (for the expiry of anonymous identities). */
export function touchIdentity(ctx: ServerContext, identity: string): void {
  ctx.records.db.run(
    'INSERT INTO identity_seen (identity, seen_at) VALUES (:identity, :now) ON CONFLICT(identity) DO UPDATE SET seen_at = :now',
    { identity, now: ctx.records.now() },
  );
}

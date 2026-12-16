/**
 * Verification (ověření) of the demo: bank, state identity, office, parent.
 * The signing of the credential by the instance is real, the identity check
 * behind it is pretended: the demo trusts what the person says.
 */
import {
  CodeError,
  isTier,
  tierAtLeast,
  tierRank,
  verifySignedCode,
  type BodyOf,
  type Tier,
} from '@beroun/records';
import type { Hono } from 'hono';
import type { ServerContext } from '../registry.js';
import { CODE_KINDS, type VerifyCodeData } from './codes.js';
import { bad, forbidden, jsonBody, newApi, optStr, requireViewer, str } from './http.js';
import { issueCredential, METHOD_TIERS } from './issue.js';
import { guardianOf, isOfficial, latestCredential } from './state.js';
import { RecordError } from '@beroun/records';

type AgeGroup = NonNullable<BodyOf<'credential'>['ageGroup']>;
const AGE_GROUPS: readonly AgeGroup[] = ['under13', '13to15', '15to18', 'adult'];

function instanceOf(ctx: ServerContext, body: Record<string, unknown>): string {
  const instance = str(body, 'instance');
  if (!ctx.records.config.instances.some((i) => i.id === instance)) {
    throw new RecordError('unknown_instance', `Neznámá instance: ${instance}.`);
  }
  return instance;
}

function tierOf(body: Record<string, unknown>): Tier {
  const tier = body.tier;
  if (!isTier(tier) || tier === 'anonymous') throw bad('Vyber stupeň ověření.');
  return tier;
}

/** Verifies a code shown by a person and checks that the key belongs to the identity inside. */
export async function readPersonCode(
  ctx: ServerContext,
  code: string,
  kind: string,
): Promise<{ data: VerifyCodeData; key: string }> {
  let verified;
  try {
    verified = await verifySignedCode<VerifyCodeData>(code, { kind, now: ctx.records.now() });
  } catch (error) {
    if (error instanceof CodeError) throw forbidden(error.message);
    throw error;
  }
  const identity = verified.data?.identity;
  const key = ctx.records.keyRow(verified.key);
  if (
    typeof identity !== 'string' ||
    !key ||
    key.identity !== identity ||
    key.revoked_at !== null
  ) {
    throw forbidden('Kód nepatří k žádné platné identitě. Je podvržený nebo zamčený.');
  }
  return { data: verified.data, key: verified.key };
}

export function verifyRoutes(ctx: ServerContext): Hono {
  const api = newApi();
  const { records } = ctx;

  /** Bank or state identity: the person comes back and says which tier "came out". */
  api.post('/verify', async (c) => {
    const viewer = await requireViewer(c, records);
    const body = await jsonBody(c);
    const instance = instanceOf(ctx, body);
    const method = str(body, 'method');
    if (method !== 'bank' && method !== 'stateId') {
      throw bad('Tímhle způsobem jde ověřit jen banka nebo státní identita.');
    }
    const tier = tierOf(body);
    if (!METHOD_TIERS[method].includes(tier)) {
      throw forbidden('Tenhle způsob ověření takový stupeň nedává.');
    }
    if (guardianOf(records, viewer.identity, instance)) {
      throw forbidden('Dětský účet potvrzuje rodič, ne banka.');
    }
    const item = await issueCredential(records, {
      instance,
      subject: viewer.identity,
      tier,
      ageGroup: 'adult',
      method,
    });
    return c.json({ hash: item.hash, tier });
  });

  /** An official at the counter confirms a code the person shows. */
  api.post('/office/confirm', async (c) => {
    const viewer = await requireViewer(c, records);
    const body = await jsonBody(c);
    const { data } = await readPersonCode(ctx, str(body, 'code'), CODE_KINDS.verifyOffice);
    const instance = data.instance;
    if (!records.config.instances.some((i) => i.id === instance)) {
      throw new RecordError('unknown_instance', `Neznámá instance: ${instance}.`);
    }
    if (!isOfficial(records, viewer.identity, instance)) {
      throw forbidden('Potvrzovat smí jen člen úřadu (odboru) téhle instance.');
    }
    const tier = tierOf(body);
    if (!METHOD_TIERS.office.includes(tier))
      throw forbidden('Úřad dává stupeň „bydlí“ nebo „občan“.');
    if (data.identity === viewer.identity) throw forbidden('Sám sebe potvrdit nemůžeš.');
    const item = await issueCredential(records, {
      instance,
      subject: data.identity,
      tier,
      ageGroup: 'adult',
      method: 'office',
    });
    return c.json({ hash: item.hash, identity: data.identity, tier });
  });

  /** A parent confirms the account of a child. */
  api.post('/parent/confirm', async (c) => {
    const viewer = await requireViewer(c, records);
    const body = await jsonBody(c);
    const { data } = await readPersonCode(ctx, str(body, 'code'), CODE_KINDS.verifyParent);
    const instance = data.instance;
    if (!records.config.instances.some((i) => i.id === instance)) {
      throw new RecordError('unknown_instance', `Neznámá instance: ${instance}.`);
    }
    if (data.identity === viewer.identity) throw forbidden('Sám sebe potvrdit nemůžeš.');
    const parent = latestCredential(records, viewer.identity, instance);
    const own = records.effectiveTier(viewer.identity, instance).tier;
    if (!tierAtLeast(own, 'resident') || !parent || parent.guardian) {
      throw forbidden('Dítě potvrdí jen rodič, který je sám ověřený jako bydlící nebo občan.');
    }
    const ageGroup = optStr(body, 'ageGroup') as AgeGroup | undefined;
    if (!ageGroup || !AGE_GROUPS.includes(ageGroup) || ageGroup === 'adult') {
      throw bad('Vyber věkovou skupinu dítěte.');
    }
    const tier = body.tier === undefined ? own : tierOf(body);
    if (tierRank(tier) > tierRank(own)) {
      throw forbidden('Dítě nemůže mít vyšší stupeň než rodič.');
    }
    const item = await issueCredential(records, {
      instance,
      subject: data.identity,
      tier,
      ageGroup,
      guardian: viewer.identity,
      method: 'parent',
    });
    return c.json({ hash: item.hash, identity: data.identity, tier, ageGroup });
  });

  return api;
}

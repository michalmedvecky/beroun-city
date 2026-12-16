/**
 * Server part of package 10, badges and Berounské hodiny: checks of a badge
 * code, of confirmations of hours and of redemptions of credit, plus the
 * leaderboard of groups. Mounted at /api/badges.
 */
import {
  BADGE_CODE_KIND,
  BADGE_CODE_SKEW_MS,
  CodeError,
  RecordTypes,
  creditBalance,
  rewardById,
  verifySignedCode,
  type BadgeCodeData,
  type BodyOf,
  type SignedRecord,
} from '@beroun/records';
import type { Hono } from 'hono';
import { forbidden, newApi } from '../identity/http.js';
import { institutionsOf, membersOf } from '../identity/state.js';
import type { ServerContext } from '../registry.js';
import type { RecordService } from '../../records/index.js';
import { goingOf } from '../calendar/index.js';

function bodiesOf<K extends 'badge' | 'hoursConfirmation' | 'rewardRedemption'>(
  records: RecordService,
  key: K,
  where: string,
  params: Record<string, string | number>,
): BodyOf<K>[] {
  const rows = records.db.all<{ json: string }>(
    `SELECT json FROM records WHERE type = :type AND status = 'active' AND json IS NOT NULL AND ${where}`,
    { type: RecordTypes[key].type, ...params },
  );
  return rows.map((row) => (JSON.parse(row.json) as SignedRecord<string, BodyOf<K>>).body);
}

/** Hours of a person: confirmed by organizers minus spent on rewards. */
export function hoursOf(records: RecordService, identity: string) {
  const confirmed = bodiesOf(
    records,
    'hoursConfirmation',
    "json_extract(json, '$.body.volunteer') = :who",
    { who: identity },
  ).map((b) => b.hours);
  const spent = bodiesOf(records, 'rewardRedemption', 'author = :who', { who: identity }).map(
    (b) => b.hours,
  );
  return creditBalance(confirmed, spent);
}

export function installBadgeHooks(ctx: ServerContext): void {
  const { records } = ctx;

  records.addIngestHook(RecordTypes.badge.type, async ({ record, now }) => {
    const body = record.body as BodyOf<'badge'>;
    const mine = bodiesOf(records, 'badge', 'author = :author', { author: record.author });
    const same = mine.find(
      (b) => b.issuer === body.issuer && b.badge === body.badge && b.challenge === body.challenge,
    );
    if (same && same.code !== body.code) {
      throw forbidden('Tenhle odznak už máš.');
    }
    // The same code again is a change of what is shown (public or not): the proof was checked before.
    const republish = !!same;
    let verified;
    try {
      verified = await verifySignedCode<BadgeCodeData>(body.code, {
        kind: BADGE_CODE_KIND,
        now,
        skewMs: republish ? Number.POSITIVE_INFINITY : BADGE_CODE_SKEW_MS,
      });
    } catch (error) {
      if (error instanceof CodeError) {
        throw forbidden(`Kód odznaku neprošel: ${error.message}`);
      }
      throw error;
    }
    const data = verified.data;
    if (
      !data ||
      data.badge !== body.badge ||
      (data.issuer ?? body.issuer) !== body.issuer ||
      data.challenge !== body.challenge
    ) {
      throw forbidden('Kód patří k jinému odznaku, než který chceš zapsat.');
    }
    if (data.to && data.to !== record.author) {
      throw forbidden('Tenhle kód byl vydaný někomu jinému.');
    }
    const key = records.keyRow(verified.key);
    const signer = key && key.revoked_at === null ? key.identity : null;
    const role = signer ? records.memberRole(body.issuer, signer) : null;
    if (!signer || (role !== 'admin' && role !== 'member')) {
      throw forbidden('Kód nepodepsal nikdo z pořadatelů. Je podvržený.');
    }
    if (signer === record.author) {
      throw forbidden('Vlastní kód si odznak nezískáš. Potřebuješ kód od někoho jiného.');
    }
    if (body.challenge) {
      const challenge = records.row(body.challenge);
      const known =
        challenge?.type === RecordTypes.challenge.type && challenge.json
          ? (
              JSON.parse(challenge.json) as SignedRecord<string, BodyOf<'challenge'>>
            ).body.badges.some((b) => b.id === body.badge)
          : false;
      if (!known) throw forbidden('Tahle výzva tenhle odznak nezná.');
    }
  });

  records.addIngestHook(RecordTypes.hoursConfirmation.type, ({ record }) => {
    const body = record.body as BodyOf<'hoursConfirmation'>;
    const shift = records.row(body.shift);
    if (!shift || shift.type !== RecordTypes.volunteerShift.type || !shift.json) {
      throw forbidden('Tahle nabídka práce tu není.');
    }
    if (shift.acting_for !== record.actingFor) {
      throw forbidden('Hodiny smí potvrdit jen instituce, která práci nabídla.');
    }
    if (body.volunteer === record.author) throw forbidden('Vlastní hodiny si nepotvrdíš.');
    const offered = (JSON.parse(shift.json) as SignedRecord<string, BodyOf<'volunteerShift'>>).body;
    if (body.hours > offered.hours) throw forbidden('Víc hodin, než práce měla, potvrdit nejde.');
    if (goingOf(ctx, body.shift).get(body.volunteer) !== true) {
      throw forbidden('Tenhle člověk se na práci nepřihlásil.');
    }
    const already = bodiesOf(
      records,
      'hoursConfirmation',
      "subject = :shift AND json_extract(json, '$.body.volunteer') = :who",
      {
        shift: body.shift,
        who: body.volunteer,
      },
    );
    if (already.length) throw forbidden('Tyhle hodiny už jsou potvrzené.');
    const audience = record.audience ?? [];
    if (!audience.includes(body.volunteer) || audience.some((a) => a !== body.volunteer)) {
      throw forbidden('Potvrzení hodin smí vidět jen dobrovolník a instituce.');
    }
  });

  records.addIngestHook(RecordTypes.rewardRedemption.type, ({ record }) => {
    const body = record.body as BodyOf<'rewardRedemption'>;
    const reward = rewardById(body.reward);
    if (!reward) throw forbidden('Tuhle odměnu město nenabízí.');
    if (body.hours !== reward.hours) throw forbidden(`Tahle odměna stojí ${reward.hours} h.`);
    if (!/^BH-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(body.cardCode))
      throw forbidden('Kód karty nemá správný tvar.');
    const { balance } = hoursOf(records, record.author);
    if (balance < reward.hours) {
      throw forbidden(
        `Na tuhle odměnu ti chybí hodiny: máš ${balance} h, potřebuješ ${reward.hours} h.`,
      );
    }
  });
}

export function badgesRoutes(ctx: ServerContext): Hono {
  installBadgeHooks(ctx);
  const api = newApi();

  /**
   * Leaderboard of groups (clubs and classes) for a challenge. Only groups,
   * never individuals: the numbers are sums over members.
   */
  api.get('/leaderboard', (c) => {
    const challenge = c.req.query('challenge') ?? '';
    if (!/^[0-9a-f]{64}$/.test(challenge)) throw forbidden('Chybí výzva.', 400);
    const rows = ctx.records.db.all<{ author: string; json: string }>(
      `SELECT author, json FROM records WHERE type = :type AND subject = :challenge
         AND status = 'active' AND json IS NOT NULL`,
      { type: RecordTypes.badge.type, challenge },
    );
    const byPerson = new Map<string, Set<string>>();
    for (const row of rows) {
      const body = (JSON.parse(row.json) as SignedRecord<string, BodyOf<'badge'>>).body;
      const set = byPerson.get(row.author) ?? new Set<string>();
      set.add(body.badge);
      byPerson.set(row.author, set);
    }
    const groups = [];
    for (const instance of ctx.records.config.instances) {
      for (const institution of institutionsOf(ctx.records, instance.id)) {
        if (institution.body.kind !== 'club' && institution.body.kind !== 'school') continue;
        const members = membersOf(ctx.records, institution.id).filter((m) => m.role !== 'readonly');
        if (!members.length) continue;
        const counts = members.map((m) => byPerson.get(m.identity)?.size ?? 0);
        groups.push({
          id: institution.id,
          name: institution.body.name,
          kind: institution.body.kind,
          instance: instance.id,
          members: members.length,
          participants: counts.filter((n) => n > 0).length,
          badges: counts.reduce((a, b) => a + b, 0),
        });
      }
    }
    groups.sort((a, b) => b.badges - a.badges || a.name.localeCompare(b.name, 'cs'));
    return c.json({ challenge, groups });
  });

  return api;
}

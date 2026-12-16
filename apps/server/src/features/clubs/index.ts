/**
 * Server part of package 10, clubs: rules for enrollments (applications of
 * children and "chci se přidat") and for attendance of trainings. Attendance
 * and children's enrollments are private records: the record service shows them
 * only to the author, the club (`actingFor`) and the people in `audience`, so
 * nobody else reads them, also not through /api/records. The hooks here make
 * sure the audience is right. Mounted at /api/clubs.
 */
import {
  RecordError,
  RecordTypes,
  resolveEnrollment,
  type BodyOf,
  type EnrollmentEntry,
  type SignedRecord,
} from '@beroun/records';
import type { Hono } from 'hono';
import { guardianOf } from '../identity/state.js';
import { newApi, forbidden, requireViewer } from '../identity/http.js';
import type { ServerContext } from '../registry.js';
import type { RecordService } from '../../records/index.js';
import { effectiveFriends } from '../identity/index.js';

function ensureAudience(
  record: SignedRecord,
  allowed: readonly (string | undefined)[],
  required: readonly string[],
  message: string,
) {
  const ok = new Set(allowed.filter((x): x is string => !!x));
  const audience = record.audience ?? [];
  if (audience.some((member) => !ok.has(member) && member !== record.author)) {
    throw forbidden(message);
  }
  for (const member of required) {
    if (member !== record.author && !audience.includes(member)) throw forbidden(message);
  }
}

/** The enrollments of a club by key (applicant, child, course), each resolved. */
export function enrollmentsOf(records: RecordService, institution: string) {
  const rows = records.db.all<{ json: string; seq: number }>(
    `SELECT json, seq FROM records WHERE type = :type AND subject = :institution
       AND status = 'active' AND json IS NOT NULL ORDER BY seq`,
    { type: RecordTypes.enrollment.type, institution },
  );
  const groups = new Map<
    string,
    { applicant: string; child?: string; course?: string; entries: EnrollmentEntry[] }
  >();
  for (const row of rows) {
    const record = JSON.parse(row.json) as SignedRecord<string, BodyOf<'enrollment'>>;
    const { body } = record;
    const key = `${body.applicant}|${body.child ?? ''}|${body.course ?? ''}`;
    const group = groups.get(key) ?? {
      applicant: body.applicant,
      ...(body.child ? { child: body.child } : {}),
      ...(body.course ? { course: body.course } : {}),
      entries: [],
    };
    group.entries.push({
      byClub: record.actingFor === institution,
      status: body.status,
      ...(body.paid ? { paid: true } : {}),
      order: row.seq,
    });
    groups.set(key, group);
  }
  return [...groups.values()].map((group) => ({ ...group, ...resolveEnrollment(group.entries) }));
}

export function installClubHooks(ctx: ServerContext): void {
  const { records } = ctx;

  records.addIngestHook(RecordTypes.enrollment.type, ({ record }) => {
    const body = record.body as BodyOf<'enrollment'>;
    if (!records.institution(body.institution)) throw forbidden('Tenhle spolek tu není.');
    if (body.course) {
      const course = records.row(body.course);
      if (
        !course ||
        course.type !== RecordTypes.event.type ||
        course.acting_for !== body.institution
      ) {
        throw forbidden('Kroužek nebo tábor musí patřit tomuhle spolku.');
      }
    }
    if (record.actingFor) {
      // The club decides.
      if (record.actingFor !== body.institution) throw forbidden('Rozhodovat smí jen sám spolek.');
      if (body.status !== 'accepted' && body.status !== 'rejected') {
        throw forbidden('Spolek smí přihlášku jen přijmout nebo zamítnout.');
      }
      if (body.child && guardianOf(records, body.child, record.instance) !== body.applicant) {
        throw forbidden('Žadatel není rodič tohoto dítěte.');
      }
      ensureAudience(
        record,
        [body.applicant, body.child, body.institution],
        [body.applicant],
        'Rozhodnutí o přihlášce smí vidět jen žadatel a spolek.',
      );
      return;
    }
    if (body.applicant !== record.author)
      throw forbidden('Přihlásit můžeš jen sebe, nebo své dítě.');
    if (body.status !== 'applied' && body.status !== 'withdrawn') {
      throw forbidden('Přijmout přihlášku smí jen spolek.');
    }
    if (body.child && guardianOf(records, body.child, record.instance) !== record.author) {
      throw forbidden('Dítě smí přihlásit jen jeho rodič.');
    }
    ensureAudience(
      record,
      [body.institution, body.child],
      [body.institution],
      'Přihláška smí jít jen spolku (a dítěti).',
    );
  });

  records.addIngestHook(RecordTypes.attendance.type, ({ record }) => {
    const body = record.body as BodyOf<'attendance'>;
    if (record.visibility === 'public') {
      throw forbidden(
        'Účast a docházka jsou neveřejné. Kdo ji uvidí, určuje okruh kámošů nebo spolek.',
      );
    }
    const event = records.row(body.event);
    if (!event || event.type === undefined) throw forbidden('Tahle akce tu není.');
    const eventType = event.type;
    if (body.status === 'going' || body.status === 'notGoing') {
      if (body.participant && body.participant !== record.author) {
        throw forbidden('„Jdu taky“ píšeš za sebe.');
      }
      if (eventType === RecordTypes.volunteerShift.type) {
        const org = event.acting_for;
        ensureAudience(
          record,
          [org ?? undefined],
          org ? [org] : [],
          'Přihlášku na práci vidí jen pořadatel.',
        );
        return;
      }
      const friends = effectiveFriends(records, record.author);
      ensureAudience(record, friends, [], '„Jdu taky“ smí vidět jen tvoji kámoši.');
      return;
    }
    // Attendance of a training: present, absent, excused.
    const club = event.acting_for;
    if (!club || eventType !== RecordTypes.event.type) {
      throw forbidden('Docházka patří k tréninku spolku.');
    }
    if (!body.participant) throw forbidden('Docházka musí říct, koho se týká.');
    const guardian = guardianOf(records, body.participant, record.instance);
    if (record.actingFor) {
      if (record.actingFor !== club)
        throw forbidden('Docházku smí odklepnout jen trenér téhož spolku.');
    } else {
      if (body.status !== 'excused') throw forbidden('Docházku smí odklepnout jen trenér.');
      if (body.participant !== record.author && guardian !== record.author) {
        throw forbidden('Omluvit smíš jen sebe nebo své dítě.');
      }
    }
    const known = enrollmentsOf(records, club).some(
      (e) =>
        e.state === 'accepted' &&
        (e.child === body.participant || (!e.child && e.applicant === body.participant)),
    );
    if (!known && records.memberRole(club, body.participant) === null) {
      throw forbidden('Tenhle člověk ve spolku není.');
    }
    ensureAudience(
      record,
      [club, body.participant, guardian ?? undefined],
      guardian ? [guardian] : [],
      'Docházku smí vidět jen spolek a rodič.',
    );
  });

  records.addIngestHook(RecordTypes.post.type, ({ record }) => {
    const body = record.body as BodyOf<'post'>;
    const match = /^album:([0-9a-f]{64})$/.exec(body.context ?? '');
    if (!match) return;
    const eventHash = match[1] as string;
    const event = records.row(eventHash);
    if (!event || event.type !== RecordTypes.event.type) throw forbidden('Tahle akce tu není.');
    const rows = records.db.all<{ json: string }>(
      `SELECT json FROM records WHERE type = :type AND subject = :event AND author = :author
         AND status = 'active' AND json IS NOT NULL ORDER BY seq DESC LIMIT 1`,
      { type: RecordTypes.attendance.type, event: eventHash, author: record.author },
    );
    const last = rows[0]
      ? (JSON.parse(rows[0].json) as SignedRecord<string, BodyOf<'attendance'>>).body.status
      : null;
    if (last !== 'going') {
      throw new RecordError(
        'forbidden',
        'Do alba smí přidávat jen ti, kdo na akci šli (klepli na „Jdu taky“).',
        [],
        403,
      );
    }
    if (!body.media?.length) throw forbidden('Do alba patří fotky.');
  });
}

export function clubsRoutes(ctx: ServerContext): Hono {
  installClubHooks(ctx);
  const api = newApi();
  /** Members of a club and children accepted into it, for the trainer's roster. Only for members. */
  api.get('/:institution/roster', async (c) => {
    const viewer = await requireViewer(c, ctx.records);
    const institution = c.req.param('institution');
    const role = ctx.records.memberRole(institution, viewer.identity);
    if (role !== 'admin' && role !== 'member') {
      throw forbidden('Soupisku vidí jen trenéři a členové spolku.');
    }
    return c.json({
      participants: enrollmentsOf(ctx.records, institution)
        .filter((e) => e.state === 'accepted' && (e.child || e.course === undefined))
        .map((e) => ({
          participant: e.child ?? e.applicant,
          parent: e.child ? e.applicant : null,
          course: e.course ?? null,
          paid: e.paid,
        })),
    });
  });
  return api;
}

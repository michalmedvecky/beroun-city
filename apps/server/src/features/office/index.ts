/**
 * Server part of package 07, the town hall ("úřad"). Mounted at /api/office.
 *
 * Questions, answers and cases are ordinary records. This feature adds:
 * - checks when they are received (a case is addressed to a real institution,
 *   an answer answers a question of the institution that signs it),
 * - the list of offices and departments one can write to,
 * - the public speed of answers per department (computed from the records),
 * - "take the admin role" for the demo, so a presenter can show swapping a clerk.
 */
import { RecordError, RecordTypes, type BodyOf } from '@beroun/records';
import type { Hono } from 'hono';
import type { RecordService } from '../../records/index.js';
import { bad, forbidden, jsonBody, newApi, requireViewer, str } from '../identity/http.js';
import { ensureMember, findOrFoundInstitution, requireTierAtLeast } from '../identity/issue.js';
import { institutionsOf } from '../identity/state.js';
import type { ServerContext } from '../registry.js';

const HOME = 'beroun';
const CITY_KINDS = ['office', 'department'];

/** Offices and departments of an instance. The demo founds "Odbor dopravy" when there is none. */
export async function departmentsOf(records: RecordService, instance: string) {
  let list = institutionsOf(records, instance).filter((i) => CITY_KINDS.includes(i.body.kind));
  if (!list.length) {
    // Same name and body as the clerk persona of package 03, so the persona finds it later.
    await findOrFoundInstitution(records, instance, {
      name: 'Odbor dopravy',
      kind: 'department',
      description: 'Silnice, parkování, MHD. Ukázkový odbor v neoficiálním demu.',
    });
    list = institutionsOf(records, instance).filter((i) => CITY_KINDS.includes(i.body.kind));
  }
  return list;
}

export interface SpeedRow {
  institution: string;
  name: string;
  asked: number;
  answered: number;
  /** Median time to the first answer in seconds, or null while nothing was answered. */
  medianSeconds: number | null;
  /** Questions waiting longer than the median of the others (for the bar in the app). */
  waiting: number;
}

/** How fast departments answer public questions. Computed from public records only. */
export function answerSpeed(records: RecordService, instance: string): SpeedRow[] {
  const rows = records.db.all<{ institution: string; asked: number; answered: number | null }>(
    `SELECT q.subject AS institution, q.created_at AS asked,
            (SELECT MIN(a.created_at) FROM records a
               WHERE a.type = :answer AND a.subject = q.hash AND a.status = 'active') AS answered
       FROM records q
      WHERE q.type = :question AND q.instance = :instance AND q.status = 'active'`,
    { question: RecordTypes.question.type, answer: RecordTypes.answer.type, instance },
  );
  const byInstitution = new Map<string, { asked: number; waits: number[] }>();
  for (const row of rows) {
    const entry = byInstitution.get(row.institution) ?? { asked: 0, waits: [] };
    entry.asked += 1;
    if (row.answered !== null) entry.waits.push((row.answered - row.asked) / 1000);
    byInstitution.set(row.institution, entry);
  }
  return institutionsOf(records, instance)
    .filter((i) => CITY_KINDS.includes(i.body.kind))
    .map((institution) => {
      const entry = byInstitution.get(institution.id) ?? { asked: 0, waits: [] };
      const sorted = [...entry.waits].sort((a, b) => a - b);
      const middle = Math.floor(sorted.length / 2);
      const median = sorted.length
        ? sorted.length % 2
          ? (sorted[middle] as number)
          : ((sorted[middle - 1] as number) + (sorted[middle] as number)) / 2
        : null;
      return {
        institution: institution.id,
        name: institution.body.name,
        asked: entry.asked,
        answered: sorted.length,
        medianSeconds: median === null ? null : Math.max(0, Math.round(median)),
        waiting: entry.asked - sorted.length,
      };
    });
}

export function installOfficeHooks(records: RecordService): void {
  records.addIngestHook(RecordTypes.question.type, ({ record }) => {
    const body = record.body as BodyOf<'question'>;
    if (!records.institution(body.institution)) {
      throw forbidden('Tahle instituce neexistuje, nemám komu dotaz poslat.');
    }
  });

  records.addIngestHook(RecordTypes.answer.type, ({ record }) => {
    const body = record.body as BodyOf<'answer'>;
    const question = records.db.get<{ subject: string }>(
      "SELECT subject FROM records WHERE hash = :hash AND type = :type AND status = 'active'",
      { hash: body.subject, type: RecordTypes.question.type },
    );
    // Answers to proposals and defects belong to other packages; only questions are checked here.
    if (question && question.subject !== record.actingFor) {
      throw forbidden('Na tenhle dotaz odpovídá jiná instituce.');
    }
  });

  records.addIngestHook(RecordTypes.case.type, ({ record }) => {
    const body = record.body as BodyOf<'case'>;
    if (!records.institution(body.institution)) {
      throw forbidden('Tahle instituce neexistuje, případ nemá kam jít.');
    }
    const audience = record.audience ?? [];
    if (!body.case && !audience.includes(body.institution)) {
      throw new RecordError(
        'forbidden',
        'Případ musí být adresovaný instituci, jinak by ho úředníci neviděli.',
        [],
        403,
      );
    }
    if (body.case) {
      // A change of state (closing, handing over) writes the institution, for the case's author.
      const root = records.db.get<{ author: string; json: string }>(
        "SELECT author, json FROM records WHERE hash = :hash AND type = :type AND status = 'active' AND json IS NOT NULL",
        { hash: body.case, type: RecordTypes.case.type },
      );
      if (!root) throw forbidden('Tenhle případ neexistuje.');
      const rootBody = (JSON.parse(root.json) as { body: BodyOf<'case'> }).body;
      const mine = record.author === root.author;
      const officials = record.actingFor === rootBody.institution;
      if (!mine && !officials)
        throw forbidden('Případ smí měnit jen ten, kdo ho otevřel, nebo úřad.');
      if (rootBody.institution !== body.institution) {
        throw forbidden('Případ patří jiné instituci.');
      }
    }
  });
}

export function officeRoutes(ctx: ServerContext): Hono {
  const { records } = ctx;
  installOfficeHooks(records);
  const api = newApi();

  api.get('/departments', async (c) => {
    const instance = c.req.query('instance') ?? HOME;
    if (!records.config.instances.some((i) => i.id === instance)) throw bad('Neznámá instance.');
    const list = await departmentsOf(records, instance);
    return c.json({
      departments: list.map((i) => ({
        id: i.id,
        name: i.body.name,
        kind: i.body.kind,
        description: i.body.description ?? null,
      })),
    });
  });

  api.get('/speed', (c) => {
    const instance = c.req.query('instance') ?? HOME;
    if (!records.config.instances.some((i) => i.id === instance)) throw bad('Neznámá instance.');
    return c.json({ instance, departments: answerSpeed(records, instance) });
  });

  /**
   * For the demo only: makes the caller the admin of a department, so a
   * presenter can show how a clerk is swapped. In production only the city
   * names admins of its departments.
   */
  api.post('/demo-admin', async (c) => {
    const viewer = await requireViewer(c, records);
    const body = await jsonBody(c);
    const id = str(body, 'institution');
    const row = records.institution(id);
    if (!row) throw bad('Takovou instituci neznám.');
    const found = institutionsOf(records, row.instance).find((i) => i.id === id);
    if (!found || !CITY_KINDS.includes(found.body.kind)) {
      throw forbidden('Správcem se v demu dá stát jen u úřadu nebo odboru.');
    }
    requireTierAtLeast(records, viewer.identity, row.instance, 'visitor', 'Převzít správu odboru');
    await ensureMember(records, row.instance, id, viewer.identity, 'admin', 'správce (naoko)');
    return c.json({ institution: id, role: 'admin' });
  });

  return api;
}

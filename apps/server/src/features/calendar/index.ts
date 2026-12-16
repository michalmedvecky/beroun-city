/**
 * Server part of package 10, calendar: who goes to an event. "Jdu taky" is a
 * private attendance record shown to the friends of the person; everybody else
 * only gets a number. Mounted at /api/calendar.
 */
import { RecordTypes, type BodyOf, type SignedRecord } from '@beroun/records';
import type { Hono } from 'hono';
import { effectiveFriends } from '../identity/index.js';
import { forbidden, newApi, requireViewer } from '../identity/http.js';
import { nicknameOf } from '../identity/state.js';
import type { ServerContext } from '../registry.js';

export interface GoingView {
  /** Friends of the reader who go. */
  friends: { identity: string; nickname: string | null }[];
  /** Everybody else who goes: just a number. */
  others: number;
  /** Does the reader go. */
  me: boolean;
}

/** Latest `going`/`notGoing` per person for an event. */
export function goingOf(ctx: ServerContext, event: string): Map<string, boolean> {
  const rows = ctx.records.db.all<{ author: string; json: string }>(
    `SELECT author, json FROM records WHERE type = :type AND subject = :event
       AND status = 'active' AND json IS NOT NULL ORDER BY seq`,
    { type: RecordTypes.attendance.type, event },
  );
  const going = new Map<string, boolean>();
  for (const row of rows) {
    const body = (JSON.parse(row.json) as SignedRecord<string, BodyOf<'attendance'>>).body;
    if (body.status === 'going') going.set(row.author, true);
    else if (body.status === 'notGoing') going.set(row.author, false);
  }
  return going;
}

export function calendarRoutes(ctx: ServerContext): Hono {
  const api = newApi();
  api.get('/events/:hash/going', async (c) => {
    const viewer = await requireViewer(c, ctx.records).catch(() => null);
    const hash = c.req.param('hash');
    if (!/^[0-9a-f]{64}$/.test(hash)) throw forbidden('Tohle není číslo akce.', 400);
    const going = goingOf(ctx, hash);
    const friends = viewer ? new Set(effectiveFriends(ctx.records, viewer.identity)) : new Set();
    const who = [...going.entries()].filter(([, yes]) => yes).map(([identity]) => identity);
    const view: GoingView = {
      friends: who
        .filter((identity) => friends.has(identity))
        .map((identity) => ({ identity, nickname: nicknameOf(ctx.records, identity) })),
      others: who.filter((identity) => !friends.has(identity) && identity !== viewer?.identity)
        .length,
      me: !!viewer && going.get(viewer.identity) === true,
    };
    return c.json(view);
  });
  return api;
}

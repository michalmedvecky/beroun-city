/**
 * Server part of package 14 (displej a prezentace). Mounted at /api/presentation.
 *
 * Everyone with the access code:
 * - `GET  /state?device=` scene, reset counter, demo clock; counts the device as inside
 * - `GET  /display/events?after=` live events for the display, only public parts
 * - `GET  /display/stats` people inside and the size of the world
 * - `GET  /federation`, `GET /trust?instance=` views of the two instances and of trust
 * - `GET  /preflight` check before the presentation
 * - `POST /personas/settle` (signed) friends and a welcome for a role-switcher character
 * - `POST /presenter` {code} unlocks the controls in this browser (cookie)
 *
 * Only with the presenter code (`PRESENTER_CODE`):
 * - `GET  /join` the link with the access code for the QR on the display
 * - `POST /control/scene|alert|alert/clear|weekly|thresholds|clock|reset|operator`
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { RecordTypes, instanceDid, type BodyOf } from '@beroun/records';
import type { Context, Hono, MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { ServerContext } from '../registry.js';
import { bad, forbidden, jsonBody, newApi, requireViewer, str } from '../identity/http.js';
import { displayEvents, lastSeq } from './display.js';
import { installOperatorGate, operatorStatus, renewOperator, revokeOperator } from './operator.js';
import { isResetting, resetNow } from './reset.js';
import { settlePersona } from './settle.js';
import { PresentationStore, isScene } from './state.js';
import { setFastTime, setLowThresholds } from './tunables.js';
import { federationView, preflight, trustView } from './views.js';

export { operatorStatus } from './operator.js';
export { displayEvents, type DisplayEvent } from './display.js';

const PRESENTER_COOKIE = 'demo_presenter';

export interface PresentationConfig {
  /** Code of the presenter. Without it the controls are off. */
  presenterCode: string | null;
  /** Address of the demo for the QR code, when the server cannot know it (proxy, hotspot). */
  publicUrl: string | null;
}

export function readPresentationConfig(env: NodeJS.ProcessEnv = process.env): PresentationConfig {
  const code = env.PRESENTER_CODE?.trim();
  const url = env.DEMO_PUBLIC_URL?.trim();
  return {
    presenterCode: code ? code : null,
    publicUrl: url ? url.replace(/\/+$/, '') : null,
  };
}

function presenterToken(code: string): string {
  return createHmac('sha256', code).update('beroun-city presenter v1').digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function isPresenter(c: Context, config: PresentationConfig): boolean {
  if (!config.presenterCode) return false;
  const cookie = getCookie(c, PRESENTER_COOKIE);
  return typeof cookie === 'string' && safeEqual(cookie, presenterToken(config.presenterCode));
}

const ALERT_LEVELS = ['info', 'warning', 'danger'] as const;

const WEEKLY_QUESTIONS = [
  'Má mít Husovo náměstí v létě víc laviček a stínu?',
  'Má být náplavka u Berounky v sobotu dopoledne bez aut?',
  'Chceš v Berouně jednou za měsíc večerní trh místních?',
];

export function presentationRoutes(
  ctx: ServerContext,
  config: PresentationConfig = readPresentationConfig(),
  env: NodeJS.ProcessEnv = process.env,
): Hono {
  const { records } = ctx;
  const store = new PresentationStore(records);
  const startedAt = Date.now();
  installOperatorGate(records, isResetting);
  // The display shows what happens in the room, not the world it starts with.
  let roomSince = lastSeq(records);
  // A restart keeps the presenter's choices for the voting thresholds and time.
  const initial = store.get();
  if (initial.lowThresholds) setLowThresholds(true);
  if (initial.clockSpeed > 1) setFastTime(true);

  const api = newApi();

  const requirePresenter: MiddlewareHandler = async (c, next) => {
    if (!config.presenterCode) {
      throw forbidden('Ovládání prezentace je vypnuté: na serveru chybí PRESENTER_CODE.');
    }
    if (!isPresenter(c, config)) throw forbidden('Tohle smí jen přednášející.', 401);
    await next();
  };

  const stateBody = (c: Context) => ({
    ...store.get(),
    presenter: isPresenter(c, config),
    presenterEnabled: !!config.presenterCode,
    inside: store.devicesInside(),
    operator: Object.fromEntries(
      records.config.instances.map((i) => [i.id, operatorStatus(records, i.id).active]),
    ),
  });

  api.get('/state', (c) => {
    const device = c.req.query('device');
    if (device) store.seen(device);
    c.header('Cache-Control', 'no-store');
    return c.json(stateBody(c));
  });

  api.get('/display/events', (c) => {
    const raw = c.req.query('after');
    const after = raw && /^\d{1,15}$/.test(raw) ? Number(raw) : null;
    c.header('Cache-Control', 'no-store');
    return c.json(displayEvents(records, after, 40, roomSince));
  });

  api.get('/display/stats', (c) => {
    const count = (type: string) =>
      records.db.get<{ count: number }>(
        "SELECT COUNT(*) AS count FROM records WHERE type = :type AND status = 'active'",
        { type },
      )?.count ?? 0;
    return c.json({
      inside: store.devicesInside(),
      identities: count(RecordTypes.identity.type),
      posts: count(RecordTypes.post.type),
      defects: count(RecordTypes.defect.type),
      offers: count(RecordTypes.offer.type),
    });
  });

  api.get('/federation', (c) => c.json(federationView(records)));

  api.get('/trust', (c) => {
    const instance = c.req.query('instance') ?? records.config.instances[0]?.id ?? 'beroun';
    if (!records.config.instances.some((i) => i.id === instance)) throw bad('Neznámá instance.');
    return c.json(trustView(records, instance));
  });

  api.get('/preflight', (c) =>
    c.json({
      checks: preflight(records, store, {
        startedAt,
        presenterEnabled: !!config.presenterCode,
        env,
      }),
    }),
  );

  api.post('/personas/settle', async (c) => {
    const viewer = await requireViewer(c, records);
    const body = await jsonBody(c);
    return c.json(await settlePersona(records, viewer.identity, str(body, 'persona')));
  });

  api.post('/presenter', async (c) => {
    if (!config.presenterCode) {
      throw forbidden('Ovládání prezentace je vypnuté: na serveru chybí PRESENTER_CODE.');
    }
    const body = await jsonBody(c);
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    if (!safeEqual(code, config.presenterCode)) throw forbidden('Tenhle kód nesedí.', 401);
    setCookie(c, PRESENTER_COOKIE, presenterToken(config.presenterCode), {
      httpOnly: true,
      sameSite: 'Strict',
      path: '/api/presentation',
      maxAge: 60 * 60 * 12,
      secure:
        new URL(c.req.url).protocol === 'https:' || c.req.header('x-forwarded-proto') === 'https',
    });
    return c.json({ presenter: true });
  });

  api.delete('/presenter', (c) => {
    deleteCookie(c, PRESENTER_COOKIE, { path: '/api/presentation' });
    return c.json({ presenter: false });
  });

  // ---------------------------------------------------------------- presenter only

  api.get('/join', requirePresenter, (c) =>
    c.json({ publicUrl: config.publicUrl, accessCode: ctx.config.accessCode }),
  );

  api.post('/control/scene', requirePresenter, async (c) => {
    const scene = (await jsonBody(c)).scene;
    if (!isScene(scene)) throw bad('Neznámá scéna.');
    return c.json(store.update({ scene }));
  });

  api.post('/control/alert', requirePresenter, async (c) => {
    const body = await jsonBody(c);
    const level = ALERT_LEVELS.find((l) => l === body.level) ?? 'danger';
    const minutes = Math.min(Math.max(Number(body.minutes) || 30, 1), 24 * 60);
    const instance = typeof body.instance === 'string' ? body.instance : 'beroun';
    const item = await records.signAs(
      { instance },
      'alert',
      {
        level,
        title: str(body, 'title').slice(0, 120),
        text: str(body, 'text').slice(0, 2000),
        ...(typeof body.area === 'string' && body.area ? { area: body.area.slice(0, 200) } : {}),
      },
      { instance, expiresAt: new Date(records.now() + minutes * 60_000).toISOString() },
    );
    return c.json({ hash: item.hash });
  });

  api.post('/control/alert/clear', requirePresenter, async (c) => {
    let cleared = 0;
    for (const instance of records.config.instances) {
      const rows = records.db.all<{ hash: string }>(
        `SELECT hash FROM records WHERE type = :type AND author = :author AND status = 'active'
           AND (expires_at IS NULL OR expires_at > :now)`,
        { type: RecordTypes.alert.type, author: instanceDid(instance.id), now: records.now() },
      );
      for (const row of rows) {
        await records.signAs(
          { instance: instance.id },
          'retraction',
          { subject: row.hash },
          { instance: instance.id, expiresAt: null },
        );
        cleared++;
      }
    }
    return c.json({ cleared });
  });

  api.post('/control/weekly', requirePresenter, async (c) => {
    const body = await jsonBody(c);
    const asked = typeof body.question === 'string' ? body.question.trim() : '';
    const index = records.db.get<{ count: number }>(
      'SELECT COUNT(*) AS count FROM records WHERE type = :type',
      { type: RecordTypes.poll.type },
    )?.count;
    const question = asked || WEEKLY_QUESTIONS[(index ?? 0) % WEEKLY_QUESTIONS.length];
    const minutes = Math.min(Math.max(Number(body.minutes) || 20, 1), 7 * 24 * 60);
    const now = records.now();
    const poll: BodyOf<'poll'> = {
      title: 'Otázka týdne',
      question: (question as string).slice(0, 1000),
      kind: 'weekly',
      options: [
        { id: 'yes', label: 'Ano' },
        { id: 'no', label: 'Ne' },
      ],
      mode: 'single',
      eligibility: { minTier: 'resident', instances: ['beroun'] },
      opensAt: new Date(now - 1000).toISOString(),
      closesAt: new Date(now + minutes * 60_000).toISOString(),
    };
    const item = await records.signAs({ instance: 'beroun' }, 'poll', poll, {
      instance: 'beroun',
    });
    return c.json({ hash: item.hash });
  });

  api.post('/control/thresholds', requirePresenter, async (c) => {
    const low = (await jsonBody(c)).low === true;
    setLowThresholds(low);
    return c.json(store.update({ lowThresholds: low }));
  });

  api.post('/control/clock', requirePresenter, async (c) => {
    const speed = Number((await jsonBody(c)).speed);
    if (![1, 10, 60].includes(speed)) throw bad('Rychlost času je 1, 10 nebo 60.');
    setFastTime(speed > 1);
    return c.json(store.update({ clockSpeed: speed }));
  });

  api.post('/control/reset', requirePresenter, async (c) => {
    const result = await resetNow(records, store);
    roomSince = lastSeq(records);
    return c.json(result);
  });

  api.post('/control/operator', requirePresenter, async (c) => {
    const body = await jsonBody(c);
    const instance = str(body, 'instance');
    if (!records.config.instances.some((i) => i.id === instance)) throw bad('Neznámá instance.');
    if (body.action === 'revoke') await revokeOperator(records, instance);
    else if (body.action === 'renew') await renewOperator(records, instance);
    else throw bad('Akce je revoke nebo renew.');
    return c.json(operatorStatus(records, instance));
  });

  return api;
}

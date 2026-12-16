/**
 * Server part of package 08 (Každý den): configuration for the client (map tiles,
 * push key), web push subscriptions and the check of defect locations.
 * Mounted at /api/today. Defects, alerts and the wallet are ordinary records.
 */
import { RecordError, RecordTypes, type BodyOf } from '@beroun/records';
import { Hono } from 'hono';
import type { ServerContext } from '../registry.js';
import { readTodayConfig, type TodayConfig } from './config.js';
import { PushHub, pushAlerts, webPushSender, type PushSender, type PushTopic } from './push.js';

export { readTodayConfig, tileOrigin } from './config.js';
export { PushHub, pushAlerts } from './push.js';

/** Where defects may be reported: Beroun and its surroundings (microdegrees). */
export const DEFECT_AREA = {
  minLat: 49_800_000,
  maxLat: 50_100_000,
  minLon: 13_800_000,
  maxLon: 14_350_000,
};

export interface TodayOptions {
  config?: TodayConfig;
  sender?: PushSender | null;
}

function isTopics(value: unknown): value is PushTopic[] {
  return Array.isArray(value) && value.every((t) => t === 'alerts' || t === 'morning');
}

function isSubscription(
  value: unknown,
): value is { endpoint: string; keys: { p256dh: string; auth: string } } {
  if (!value || typeof value !== 'object') return false;
  const v = value as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  return (
    typeof v.endpoint === 'string' &&
    v.endpoint.startsWith('https://') &&
    v.endpoint.length < 2000 &&
    typeof v.keys?.p256dh === 'string' &&
    typeof v.keys?.auth === 'string'
  );
}

export function todayRoutes(ctx: ServerContext, options: TodayOptions = {}): Hono {
  const config = options.config ?? readTodayConfig();
  const sender = options.sender === undefined ? webPushSender(config.push) : options.sender;
  const hub = new PushHub(ctx.config.records.dataDir, sender, ctx.records.now);

  ctx.records.addIngestHook(RecordTypes.defect.type, ({ record }) => {
    const { location } = record.body as BodyOf<'defect'>;
    if (
      location.lat < DEFECT_AREA.minLat ||
      location.lat > DEFECT_AREA.maxLat ||
      location.lon < DEFECT_AREA.minLon ||
      location.lon > DEFECT_AREA.maxLon
    ) {
      throw new RecordError(
        'forbidden',
        'Závadu jde nahlásit jen v Berouně a nejbližším okolí. Zkontroluj místo na mapě.',
        [],
        403,
      );
    }
  });

  if (sender) {
    pushAlerts(ctx.records, hub);
    const timer = setInterval(() => void hub.maybeSendMorning(config.push.morningHour), 60_000);
    timer.unref();
  }

  const app = new Hono();

  app.get('/config', (c) =>
    c.json({
      map: config.map,
      push: { enabled: hub.enabled, publicKey: hub.enabled ? config.push.publicKey : null },
    }),
  );

  app.post('/push/subscribe', async (c) => {
    if (!hub.enabled)
      return c.json(
        {
          error: 'push_disabled',
          message: 'Upozornění v telefonu nejsou na tomhle serveru zapnutá.',
        },
        503,
      );
    const body: unknown = await c.req.json().catch(() => null);
    const input = body as { subscription?: unknown; topics?: unknown } | null;
    if (!input || !isSubscription(input.subscription) || !isTopics(input.topics)) {
      return c.json({ error: 'malformed', message: 'Přihláška k upozorněním je neúplná.' }, 400);
    }
    hub.subscribe(input.subscription, input.topics);
    return c.json({ subscribed: true });
  });

  app.post('/push/unsubscribe', async (c) => {
    const body = (await c.req.json().catch(() => null)) as { endpoint?: unknown } | null;
    if (typeof body?.endpoint === 'string') hub.unsubscribe(body.endpoint);
    return c.json({ subscribed: false });
  });

  return app;
}

import { resolve } from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import { secureHeaders } from 'hono/secure-headers';
import {
  ACCESS_COOKIE,
  ACCESS_MAX_AGE_SECONDS,
  accessToken,
  hasAccess,
  isValidCode,
  requireAccess,
} from './access.js';
import type { ServerConfig } from './config.js';
import { tileOrigin } from './features/today/config.js';
import { SERVER_FEATURES, type ServerFeature } from './features/registry.js';
import { recordRoutes, type RecordService } from './records/index.js';
import {
  DEFAULT_SECURITY,
  OpsStats,
  accessAttempts,
  apiProtection,
  opsRoutes,
} from './security.js';

export const ROBOTS_TXT = 'User-agent: *\nDisallow: /\n';

function isHttps(url: string, forwardedProto: string | undefined): boolean {
  return new URL(url).protocol === 'https:' || forwardedProto === 'https';
}

export interface AppServices {
  /** Without it the record API is not mounted (tests of the shell only). */
  records?: RecordService;
  /** Server features; default the registry. */
  features?: readonly ServerFeature[];
}

export function createApp(config: ServerConfig, services: AppServices = {}): Hono {
  const app = new Hono();
  const security = config.security ?? DEFAULT_SECURITY;
  const stats = new OpsStats();
  const attempts = accessAttempts(security);
  // The only third-party host: the map tile server, when MAP_TILE_URL is set (package 08).
  const tileHosts = [tileOrigin()].filter((host): host is string => host !== null);
  // Photos of the district guide (package 11): thumbnails from Wikimedia Commons, nothing else.
  const photoHost = 'https://upload.wikimedia.org';

  // Search engines must never index the closed demo.
  app.use('*', async (c, next) => {
    await next();
    c.header('X-Robots-Tag', 'noindex, nofollow, noarchive');
  });
  app.use(
    '*',
    secureHeaders({
      // The client loads nothing from third parties.
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'blob:', ...tileHosts, photoHost],
        styleSrc: ["'self'", "'unsafe-inline'"],
        connectSrc: ["'self'", ...tileHosts, photoHost],
        workerSrc: ["'self'"],
        manifestSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'none'"],
      },
      // Camera (QR scan, photos), location and microphone only for this site, nothing else.
      permissionsPolicy: {
        camera: ['self'],
        geolocation: ['self'],
        microphone: ['self'],
        payment: [],
        usb: [],
      },
    }),
  );

  // Limits per address and request sizes on the whole API (package 15).
  app.use(
    '/api/*',
    apiProtection(
      security,
      stats,
      Math.max(config.records.maxImageBytes, config.records.maxVideoBytes),
    ),
  );

  app.get('/robots.txt', (c) => c.text(ROBOTS_TXT));

  // Health check stays open so that the hosting can probe it. It reveals nothing.
  app.get('/api/health', (c) => c.json({ status: 'ok' }));

  app.get('/api/access', (c) => c.json({ granted: hasAccess(c, config.accessCode) }));

  app.post('/api/access', async (c) => {
    if (attempts.blocked(c)) {
      c.header('Retry-After', '600');
      return c.json({ granted: false, message: 'Moc pokusů. Zkus to za deset minut.' }, 429);
    }
    const body: unknown = await c.req.json().catch(() => null);
    const code = body && typeof body === 'object' && 'code' in body ? body.code : undefined;
    if (!isValidCode(code, config.accessCode)) {
      attempts.fail(c);
      return c.json({ granted: false, message: 'Tenhle kód nesedí.' }, 401);
    }
    setCookie(c, ACCESS_COOKIE, accessToken(config.accessCode), {
      httpOnly: true,
      sameSite: 'Lax',
      path: '/',
      maxAge: ACCESS_MAX_AGE_SECONDS,
      secure: isHttps(c.req.url, c.req.header('x-forwarded-proto')),
    });
    return c.json({ granted: true });
  });

  app.delete('/api/access', (c) => {
    deleteCookie(c, ACCESS_COOKIE, { path: '/' });
    return c.json({ granted: false });
  });

  // Every other API route needs the access cookie. Feature packages mount here.
  app.use('/api/*', requireAccess(config.accessCode));
  if (services.records) {
    const records = services.records;
    app.route('/api/ops', opsRoutes(security, stats, records));
    app.route('/api', recordRoutes(records));
    for (const feature of services.features ?? SERVER_FEATURES) {
      app.route(`/api/${feature.path}`, feature.routes({ config, records }));
    }
  }
  app.all('/api/*', (c) => c.json({ error: 'not_found' }, 404));

  if (config.webDistDir) {
    const root = config.webDistDir;
    app.use(
      '*',
      serveStatic({
        root,
        onFound: (path, c) => {
          const noCache = /(index\.html|sw\.js|manifest\.webmanifest)$/.test(path);
          c.header(
            'Cache-Control',
            noCache
              ? 'no-cache'
              : path.includes('/assets/')
                ? 'public, max-age=31536000, immutable'
                : 'public, max-age=3600',
          );
        },
      }),
    );
    // Single page app: unknown paths get the shell, the client decides what to show.
    app.get('*', serveStatic({ path: resolve(root, 'index.html') }));
  }

  return app;
}

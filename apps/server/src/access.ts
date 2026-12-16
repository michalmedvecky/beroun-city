import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Context, MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';

export const ACCESS_COOKIE = 'demo_access';
/** How long a device stays inside after entering the code. */
export const ACCESS_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

/**
 * The cookie holds an HMAC derived from the access code, not the code itself.
 * Changing the code in the environment therefore logs everybody out.
 */
export function accessToken(accessCode: string): string {
  return createHmac('sha256', accessCode).update('beroun-city demo access v1').digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function isValidCode(candidate: unknown, accessCode: string): boolean {
  if (typeof candidate !== 'string') return false;
  return safeEqual(candidate.trim(), accessCode);
}

export function hasAccess(c: Context, accessCode: string): boolean {
  const cookie = getCookie(c, ACCESS_COOKIE);
  return typeof cookie === 'string' && safeEqual(cookie, accessToken(accessCode));
}

/**
 * Other assistants keep no cookies: the read-only MCP server (package 12) also
 * takes the access code as `Authorization: Bearer <code>`. Only under /api/mcp.
 */
export function hasBearerAccess(c: Context, accessCode: string): boolean {
  if (!new URL(c.req.url).pathname.startsWith('/api/mcp')) return false;
  const header = c.req.header('authorization');
  return !!header?.startsWith('Bearer ') && isValidCode(header.slice('Bearer '.length), accessCode);
}

/** Rejects requests without a valid access cookie. */
export function requireAccess(accessCode: string): MiddlewareHandler {
  return async (c, next) => {
    if (!hasAccess(c, accessCode) && !hasBearerAccess(c, accessCode)) {
      return c.json({ error: 'access_required', message: 'Nejdřív zadej přístupový kód.' }, 401);
    }
    await next();
  };
}

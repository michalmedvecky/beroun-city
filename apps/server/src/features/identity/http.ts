import { RecordError } from '@beroun/records';
import { Hono, type Context } from 'hono';
import type { RecordService, Viewer } from '../../records/index.js';

/** A Hono app that answers `RecordError` the way the record API does. */
export function newApi(): Hono {
  const api = new Hono();
  api.onError((error, c) => {
    if (error instanceof RecordError) {
      return c.json(
        {
          error: error.code,
          message: error.message,
          ...(error.issues.length ? { issues: error.issues } : {}),
        },
        error.status as 400,
      );
    }
    console.error(error);
    return c.json({ error: 'server_error', message: 'Na serveru se něco pokazilo.' }, 500);
  });
  return api;
}

export function forbidden(message: string, status = 403): RecordError {
  return new RecordError('forbidden', message, [], status);
}

export function bad(message: string): RecordError {
  return new RecordError('malformed', message);
}

/** The identity behind `Authorization: Signed <code>`. Throws 401 without it. */
export async function requireViewer(c: Context, service: RecordService): Promise<Viewer> {
  const header = c.req.header('authorization');
  if (!header?.startsWith('Signed ')) {
    throw forbidden('Tohle chce identitu s klíčem v zařízení.', 401);
  }
  return service.viewerFromCode(header.slice('Signed '.length));
}

export async function jsonBody(c: Context): Promise<Record<string, unknown>> {
  const body: unknown = await c.req.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw bad('Tělo požadavku není platný JSON.');
  }
  return body as Record<string, unknown>;
}

export function str(body: Record<string, unknown>, name: string): string {
  const value = body[name];
  if (typeof value !== 'string' || !value) throw bad(`Chybí pole ${name}.`);
  return value;
}

export function optStr(body: Record<string, unknown>, name: string): string | undefined {
  const value = body[name];
  return typeof value === 'string' && value ? value : undefined;
}

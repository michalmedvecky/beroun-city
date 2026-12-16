import { createSignedCode } from '@beroun/records';
import { RecordsApiError } from '@beroun/records/client';
import { useEffect, useState } from 'react';
import { identityStore } from '../../identity/store';
import { useDemoState } from '../../demo/DemoState';

async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const who = method === 'POST' ? await identityStore.current() : null;
  const headers: Record<string, string> =
    body === undefined ? {} : { 'Content-Type': 'application/json' };
  if (who) {
    headers.Authorization = `Signed ${await createSignedCode('session', { identity: who.identity }, who.signer, { ttlSeconds: 300 })}`;
  }
  const res = await fetch(`/api/office${path}`, {
    method,
    credentials: 'same-origin',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as
    (T & { error?: string; message?: string }) | null;
  if (!res.ok) {
    throw new RecordsApiError(
      res.status,
      json?.error ?? 'http_error',
      json?.message ?? `Server odpověděl ${res.status}.`,
    );
  }
  return json as T;
}

export interface Department {
  id: string;
  name: string;
  kind: string;
  description: string | null;
}

export interface SpeedRow {
  institution: string;
  name: string;
  asked: number;
  answered: number;
  medianSeconds: number | null;
  waiting: number;
}

export const officeApi = {
  departments: (instance: string) =>
    call<{ departments: Department[] }>(
      'GET',
      `/departments?instance=${encodeURIComponent(instance)}`,
    ),
  speed: (instance: string) =>
    call<{ departments: SpeedRow[] }>('GET', `/speed?instance=${encodeURIComponent(instance)}`),
  takeAdmin: (institution: string) =>
    call<{ role: string }>('POST', '/demo-admin', { institution }),
};

/** Offices and departments of the chosen instance. */
export function useDepartments() {
  const { instance } = useDemoState();
  const [state, setState] = useState<{ instance: string; departments: Department[] } | null>(null);
  useEffect(() => {
    let active = true;
    officeApi
      .departments(instance)
      .then((res) => active && setState({ instance, departments: res.departments }))
      .catch(() => active && setState({ instance, departments: [] }));
    return () => {
      active = false;
    };
  }, [instance]);
  const ready = state?.instance === instance;
  return { departments: ready ? state.departments : [], loaded: ready };
}

/** "3 hodiny", "2 dny": time in words, for the speed of answers. */
export function durationWords(seconds: number): string {
  if (seconds < 90) return 'chvíli';
  if (seconds < 3600 * 1.5) return `${Math.round(seconds / 60)} min`;
  if (seconds < 86400 * 1.5) return `${Math.round(seconds / 3600)} h`;
  return `${Math.round(seconds / 86400)} dní`;
}

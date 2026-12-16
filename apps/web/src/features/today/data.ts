/** Data of the morning overview: open data from the server and records. */
import { useEffect, useState } from 'react';
import { fold } from './storage';
import type { LiveDeparture, TransportData } from './transport';

export interface OpenSource {
  name: string;
  url: string;
  fetchedAt?: string;
  license?: string;
}

export type Loaded<T> =
  | { state: 'loading' }
  | { state: 'missing'; message: string }
  | { state: 'ready'; data: T; source?: OpenSource; fetchedAt?: string };

async function getOpen<T>(path: string): Promise<Loaded<T>> {
  try {
    const res = await fetch(path, { credentials: 'same-origin' });
    if (res.status === 404) {
      const body = (await res.json().catch(() => null)) as { message?: string } | null;
      return { state: 'missing', message: body?.message ?? 'Tahle data ještě nejsou načtená.' };
    }
    if (!res.ok) return { state: 'missing', message: 'Server tohle teď nedal.' };
    const json = (await res.json()) as { source?: OpenSource; fetchedAt?: string } & T;
    return { state: 'ready', data: json, source: json.source, fetchedAt: json.fetchedAt };
  } catch {
    return { state: 'missing', message: 'Nepovedlo se spojit se serverem.' };
  }
}

function useOpen<T>(path: string | null): Loaded<T> {
  const [result, setResult] = useState<{ path: string; value: Loaded<T> } | null>(null);
  useEffect(() => {
    if (!path) return;
    let active = true;
    void getOpen<T>(path).then((value) => active && setResult({ path, value }));
    return () => {
      active = false;
    };
  }, [path]);
  return result && result.path === path ? result.value : { state: 'loading' };
}

/** Streets of the town the person can choose from. */
export interface StreetChoices {
  streets: string[];
  /** True when the list comes from the address register, false for the built-in one. */
  fromRegister: boolean;
  source?: OpenSource;
}

/** A short list used while the address register is not imported (named in docs/pruzkum). */
export const FALLBACK_STREETS = [
  'Bezručova',
  'Česká',
  'Holandská',
  'Husovo náměstí',
  'Jungmannova',
  'Karly Machové',
  'Na Parkáně',
  'Obchodní',
  'Plzeňská',
  'U Kasáren',
  'Wagnerovo náměstí',
  'Zahořanská',
];

export function useStreetChoices(query: string): StreetChoices {
  const trimmed = query.trim();
  const path =
    trimmed.length >= 2
      ? `/api/opendata/addresses?q=${encodeURIComponent(trimmed)}&limit=200`
      : null;
  const probe = useOpen<{ items: { street: string }[] }>(path ?? '/api/opendata/addresses?limit=1');
  if (probe.state === 'ready' && path) {
    const streets = [...new Set(probe.data.items.map((a) => a.street).filter(Boolean))].sort(
      (a, b) => a.localeCompare(b, 'cs'),
    );
    return { streets, fromRegister: true, source: probe.source };
  }
  if (probe.state === 'ready' && !path) {
    return { streets: FALLBACK_STREETS, fromRegister: true, source: probe.source };
  }
  const folded = fold(trimmed);
  return {
    streets: FALLBACK_STREETS.filter((s) => !folded || fold(s).includes(folded)),
    fromRegister: false,
  };
}

export function useTransport(stopPrefix: string) {
  const timetable = useOpen<TransportData>(
    `/api/opendata/transport?stop=${encodeURIComponent(stopPrefix)}`,
  );
  const live = useOpen<{ items: LiveDeparture[] }>('/api/opendata/live-departures');
  return { timetable, live };
}

export interface ConfigResponse {
  map: { tileUrl: string | null; attribution: string; maxZoom: number };
  push: { enabled: boolean; publicKey: string | null };
}

let configPromise: Promise<ConfigResponse> | null = null;

/** Map and push settings of the server (read once). */
export function loadConfig(): Promise<ConfigResponse> {
  configPromise ??= fetch('/api/today/config', { credentials: 'same-origin' })
    .then((res) => {
      if (!res.ok) throw new Error('config');
      return res.json() as Promise<ConfigResponse>;
    })
    .catch(() => {
      configPromise = null;
      return {
        map: { tileUrl: null, attribution: '© přispěvatelé OpenStreetMap', maxZoom: 18 },
        push: { enabled: false, publicKey: null },
      };
    });
  return configPromise;
}

export function useConfig(): ConfigResponse | null {
  const [config, setConfig] = useState<ConfigResponse | null>(null);
  useEffect(() => {
    let active = true;
    void loadConfig().then((next) => active && setConfig(next));
    return () => {
      active = false;
    };
  }, []);
  return config;
}

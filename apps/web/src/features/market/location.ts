/**
 * The reader's own position. It stays in this browser: it is never put into a
 * request, a record or a log. Distances are computed here (docs/05-soukromi.md,
 * oddíl Poloha). The position comes from the phone (geolocation) or from a place
 * chosen from a short list, because a demo room has no GPS signal.
 */
import { toPoint, type Point } from '@beroun/records';
import { useCallback, useEffect, useSyncExternalStore } from 'react';

export interface DemoPlace {
  id: string;
  label: string;
  point: Point;
}

export const DEMO_PLACES: readonly DemoPlace[] = [
  { id: 'beroun', label: 'Beroun, Husovo náměstí', point: toPoint(49.9639, 14.0722) },
  { id: 'nadrazi', label: 'Beroun, nádraží', point: toPoint(49.9647, 14.0884) },
  { id: 'kralovy-dvur', label: 'Králův Dvůr, střed', point: toPoint(49.952, 14.027) },
];

export type LocationSource = 'gps' | 'chosen';

export interface ReaderLocation {
  point: Point | null;
  source: LocationSource | null;
  label: string | null;
  /** Message when the phone refused or has no location. */
  problem: string | null;
  asking: boolean;
}

let state: ReaderLocation = {
  point: null,
  source: null,
  label: null,
  problem: null,
  asking: false,
};
const listeners = new Set<() => void>();

function set(next: Partial<ReaderLocation>): void {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

export const readerLocation = {
  get: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  choose(place: DemoPlace) {
    set({ point: place.point, source: 'chosen', label: place.label, problem: null, asking: false });
  },
  clear() {
    set({ point: null, source: null, label: null, problem: null });
  },
  /** Asks the phone for its position. The answer is kept in memory only. */
  ask(): Promise<void> {
    if (!navigator.geolocation) {
      set({ problem: 'Tohle zařízení polohu neumí. Vyber místo ze seznamu.', asking: false });
      return Promise.resolve();
    }
    set({ asking: true, problem: null });
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          set({
            point: toPoint(position.coords.latitude, position.coords.longitude),
            source: 'gps',
            label: 'Tvoje poloha z telefonu',
            problem: null,
            asking: false,
          });
          resolve();
        },
        () => {
          set({
            problem: 'Polohu telefon nedal. Povol ji v prohlížeči, nebo vyber místo ze seznamu.',
            asking: false,
          });
          resolve();
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 },
      );
    });
  },
};

/** The reader's position, ask-once: the first screen that needs it asks. */
export function useReaderLocation() {
  const snapshot = useSyncExternalStore(readerLocation.subscribe, readerLocation.get);
  const ask = useCallback(() => readerLocation.ask(), []);
  useEffect(() => {
    // Ask once when the permission is already granted, so a returning user sees distances at once.
    if (state.point || state.asking || state.problem) return;
    const permissions = navigator.permissions;
    if (!permissions?.query) return;
    permissions
      .query({ name: 'geolocation' })
      .then((status) => {
        if (status.state === 'granted' && !readerLocation.get().point) void readerLocation.ask();
      })
      .catch(() => undefined);
  }, []);
  return { ...snapshot, ask, choose: readerLocation.choose, clear: readerLocation.clear };
}

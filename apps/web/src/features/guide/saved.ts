import { useSyncExternalStore } from 'react';
import type { GroupId } from './types';
import { GROUP_IDS } from './types';

/**
 * What the visitor keeps: saved places and trips, and the chosen group.
 * Only in this device (localStorage), no record and no server.
 */
interface State {
  places: string[];
  trips: string[];
  group: GroupId | null;
}

const KEY = 'beroun-guide-v1';
const listeners = new Set<() => void>();

function load(): State {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<State> | null;
    return {
      places: Array.isArray(raw?.places) ? raw.places.filter((x) => typeof x === 'string') : [],
      trips: Array.isArray(raw?.trips) ? raw.trips.filter((x) => typeof x === 'string') : [],
      group: raw?.group && (GROUP_IDS as readonly string[]).includes(raw.group) ? raw.group : null,
    };
  } catch {
    return { places: [], trips: [], group: null };
  }
}

let state: State = load();

function commit(next: State) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage may be blocked; the state stays in memory */
  }
  for (const listener of listeners) listener();
}

export function useGuideState(): State {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );
}

const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

export const togglePlace = (id: string) => commit({ ...state, places: toggle(state.places, id) });
export const toggleTrip = (id: string) => commit({ ...state, trips: toggle(state.trips, id) });
export const setGroup = (group: GroupId | null) => commit({ ...state, group });

/** Loads photos once while there is a signal, so that the service worker keeps them. */
export function warmPhotos(urls: readonly string[]) {
  for (const url of urls) {
    const image = new Image();
    image.src = url;
  }
}

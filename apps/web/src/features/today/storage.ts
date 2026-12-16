import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useDemoState } from '../../demo/DemoState';

const EVENT = 'today-setting';

function subscribe(onChange: () => void): () => void {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * A setting kept only in this device, per role of the switcher (the characters
 * and the user's own identity do not share it). Nothing here goes to the server.
 */
export function useDeviceSetting<T>(name: string, fallback: T): [T, (value: T) => void] {
  const { roleId } = useDemoState();
  const key = `today.${name}.${roleId}`;
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(key),
    () => null,
  );
  const value = useMemo<T>(() => {
    if (raw === null) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
    // The fallback is a constant of the caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw]);

  const save = useCallback(
    (next: T) => {
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Blocked storage: the value only lives until the page closes.
      }
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );
  return [value, save];
}

/** The street of "Moje ulice": only in this device. Null when not chosen. */
export function useStreet(): [string | null, (street: string | null) => void] {
  return useDeviceSetting<string | null>('street', null);
}

/** Search without diacritics and case. */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

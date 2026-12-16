/**
 * The pulse of the presentation: every open page asks the server now and then
 * for the state of the presentation (scene, reset counter, demo clock).
 *
 * - After a reset (the counter went up) the page returns to the start: role
 *   "Já", instance Beroun, demo clock in real time, the app's home.
 * - The presenter's clock speed is applied to the demo clock of the page.
 * - The request carries a random id of this browser (not an identity), so the
 *   display can say how many devices have the demo open.
 *
 * Plain polling on purpose: a phone may keep only a few connections to the
 * server and the live record stream already takes one.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { readStored, writeStored } from '../../demo/storage';
import { clockSpeed, setClockSpeed } from '../today/clock';
import { presentationCall, type PresentationState } from './api';

const EPOCH_KEY = 'beroun.epoch';
const DEVICE_KEY = 'beroun.device';

function deviceId(): string {
  let id = readStored(DEVICE_KEY);
  if (!id) {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    id = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    writeStored(DEVICE_KEY, id);
  }
  return id;
}

let state: PresentationState | null = null;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;
let interval = 5000;
let users = 0;
let countDevice = true;
let presenterSpeed: number | null = null;

function emit() {
  for (const listener of listeners) listener();
}

/** Back to the start after a reset of the demo. */
function returnToStart() {
  writeStored('beroun.role', 'own');
  writeStored('beroun.instance', 'beroun');
  try {
    sessionStorage.removeItem('demo.clock');
  } catch {
    // Storage may be blocked.
  }
  const path = window.location.pathname;
  // The presenter's own pages stay where they are: they started the reset.
  if (path.startsWith('/displej/ovladani') || path.startsWith('/displej/kontrola')) return;
  if (path.startsWith('/displej')) window.location.reload();
  else window.location.replace('/app?reset=1');
}

export function applyState(next: PresentationState): void {
  const known = readStored(EPOCH_KEY);
  writeStored(EPOCH_KEY, String(next.epoch));
  state = next;
  emit();
  if (known !== null && Number(known) !== next.epoch) {
    returnToStart();
    return;
  }
  // Only a change made by the presenter moves the clock, so a speed chosen on the
  // phone itself (wallet, today) stays until the presenter picks one.
  const previous = presenterSpeed;
  presenterSpeed = next.clockSpeed;
  if (previous === null && next.clockSpeed === 1) return;
  if (previous !== next.clockSpeed && next.clockSpeed !== clockSpeed()) {
    setClockSpeed(next.clockSpeed);
  }
}

/** Asks the server once. */
export async function pulseNow(): Promise<PresentationState | null> {
  try {
    const query = countDevice ? `?device=${deviceId()}` : '';
    const next = await presentationCall<PresentationState>(`/state${query}`);
    applyState(next);
    return next;
  } catch {
    return state;
  }
}

function schedule() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    void pulseNow().finally(() => {
      if (users > 0) schedule();
    });
  }, interval);
}

/**
 * Keeps the pulse running while mounted. The display asks more often and
 * does not count itself as a person in the room.
 */
export function usePulse(options: { everyMs?: number; countDevice?: boolean } = {}): void {
  const every = options.everyMs ?? 5000;
  const count = options.countDevice ?? true;
  useEffect(() => {
    users++;
    interval = Math.min(interval, every);
    countDevice = count;
    void pulseNow();
    schedule();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void pulseNow();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      users--;
      document.removeEventListener('visibilitychange', onVisible);
      if (users === 0 && timer) {
        clearTimeout(timer);
        timer = null;
        interval = 5000;
      }
    };
  }, [every, count]);
}

export function usePresentationState(): PresentationState | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

/** Mounted once for the whole client (App.tsx): reset and clock for every surface. */
export function PresentationRuntime() {
  const onDisplay =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/displej');
  usePulse({ everyMs: onDisplay ? 1500 : 5000, countDevice: !onDisplay });
  return null;
}

/**
 * The clock of the demo. Normally it is the real time. For presentations and
 * tests it can run faster (a parking ticket of an hour ends in a minute).
 * Only the wallet and the overview read it; records are stamped with the real time.
 */
import { useEffect, useState } from 'react';

const KEY = 'demo.clock';

interface ClockState {
  speed: number;
  /** Real time and demo time at the moment the speed was set. */
  realAt: number;
  demoAt: number;
}

function load(): ClockState {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ClockState;
      if (parsed.speed >= 1) return parsed;
    }
  } catch {
    // Storage may be blocked; the clock then runs in real time.
  }
  return { speed: 1, realAt: 0, demoAt: 0 };
}

let state = load();
const listeners = new Set<() => void>();

export function clockSpeed(): number {
  return state.speed;
}

/** Demo time in ms since 1970. */
export function demoNow(): number {
  if (state.speed === 1) return Date.now();
  return state.demoAt + (Date.now() - state.realAt) * state.speed;
}

export function setClockSpeed(speed: number): void {
  const now = demoNow();
  state =
    speed === 1 ? { speed: 1, realAt: 0, demoAt: 0 } : { speed, realAt: Date.now(), demoAt: now };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Not saved, but the page keeps working.
  }
  for (const listener of listeners) listener();
}

/** Demo time as state, refreshed every `everyMs`. */
export function useDemoNow(everyMs = 1000): number {
  const [now, setNow] = useState(demoNow);
  useEffect(() => {
    const update = () => setNow(demoNow());
    update();
    listeners.add(update);
    const timer = window.setInterval(update, everyMs);
    return () => {
      listeners.delete(update);
      window.clearInterval(timer);
    };
  }, [everyMs]);
  return now;
}

/** Real time as state, refreshed every `everyMs`. For data that follows the real clock (polls, alerts). */
export function useRealNow(everyMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(timer);
  }, [everyMs]);
  return now;
}

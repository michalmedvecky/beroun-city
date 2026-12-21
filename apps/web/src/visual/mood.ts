import { useEffect, useState } from 'react';
import { demoNow } from '../features/today/clock';
import { useVisual } from './useVisual';

/** Time of day of the drawings: it picks their colours. */
export type Mood = 'morning' | 'day' | 'dusk' | 'night';

/** The mood for an hour of the day (local time). */
export function moodForHour(hour: number): Mood {
  if (hour >= 6 && hour < 10) return 'morning';
  if (hour >= 10 && hour < 15) return 'day';
  if (hour >= 15 && hour < 18) return 'dusk';
  return 'night';
}

/** The mood now, from the demo clock; it is checked every minute. The picture theme is always the night. */
export function useMood(): Mood {
  const visual = useVisual();
  const [hour, setHour] = useState(() => new Date(demoNow()).getHours());
  useEffect(() => {
    const id = window.setInterval(() => setHour(new Date(demoNow()).getHours()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return visual ? 'night' : moodForHour(hour);
}

export const MOOD_LABELS: Record<Mood, string> = {
  morning: 'ráno',
  day: 'den',
  dusk: 'podvečer',
  night: 'noc',
};

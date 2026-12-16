import { useEffect, useRef, useState } from 'react';
import { presentationCall, type DisplayEvent } from './api';

/** Live events of the room for the display: asks the server every `everyMs`. */
export function useDisplayEvents(everyMs = 1200, keep = 8): DisplayEvent[] {
  const [events, setEvents] = useState<DisplayEvent[]>([]);
  const last = useRef<number | null>(null);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tick = async () => {
      try {
        const query = last.current === null ? '' : `?after=${last.current}`;
        const page = await presentationCall<{ events: DisplayEvent[]; last: number }>(
          `/display/events${query}`,
        );
        if (!active) return;
        // After a reset the order starts again from zero.
        if (last.current !== null && page.last < last.current) {
          last.current = null;
          setEvents([]);
        } else {
          last.current = page.last;
          if (page.events.length) {
            setEvents((current) => [...page.events.slice().reverse(), ...current].slice(0, keep));
          }
        }
      } catch {
        // The next tick tries again; the display never shows an error to the room.
      }
      if (active) timer = setTimeout(() => void tick(), everyMs);
    };
    void tick();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [everyMs, keep]);
  return events;
}

export const EVENT_ICONS: Record<DisplayEvent['kind'], string> = {
  identity: '👋',
  vote: '🗳️',
  defect: '🚧',
  post: '📰',
  friends: '🤝',
  message: '✉️',
  badge: '🏅',
  offer: '🎁',
};

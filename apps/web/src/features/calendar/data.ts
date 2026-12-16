import { RecordTypes, type BodyOf, type RecordItem } from '@beroun/records';
import { useEffect, useMemo, useState } from 'react';
import { useFriendship } from '../../identity/data';
import { useIdentity } from '../../identity/useIdentity';
import {
  bodyOf,
  sessionAuth,
  subscribeRecords,
  useInstitutions,
  useRecordList,
} from '../clubs/shared';

export type EventBody = BodyOf<'event'>;

export const SOURCES = {
  city: 'Město a instituce',
  museum: 'Muzeum',
  clubs: 'Spolky',
  friends: 'Kámoši',
  people: 'Lidé a podniky',
  opendata: 'Otevřená data',
} as const;
export type SourceKey = keyof typeof SOURCES;

export interface EventView {
  item: RecordItem;
  body: EventBody;
  source: SourceKey;
  /** Who stands behind it, for people: an institution, a person or the origin of open data. */
  sourceName: string;
  sourceUrl?: string;
}

/** All events of both instances, each with its source. Past events of the last day stay. */
export function useEvents() {
  const { identity } = useIdentity();
  const beroun = useInstitutions('beroun');
  const kd = useInstitutions('kralovy-dvur');
  const friends = useFriendship(identity).friends;
  const list = useRecordList(
    {
      type: RecordTypes.event.type,
      instance: ['beroun', 'kralovy-dvur'],
      limit: 200,
    },
    { watch: [RecordTypes.event.type], pages: 3 },
  );

  const events: EventView[] = useMemo(() => {
    const institutions = new Map([...beroun, ...kd].map((i) => [i.id, i]));
    const friendSet = new Set(friends);
    return list.items
      .map((item): EventView => {
        const body = bodyOf<EventBody>(item);
        const org = item.record.actingFor ? institutions.get(item.record.actingFor) : undefined;
        if (body.source) {
          return {
            item,
            body,
            source: 'opendata',
            sourceName: body.source.name,
            sourceUrl: body.source.url,
          };
        }
        if (org) {
          const source: SourceKey =
            org.kind === 'club'
              ? 'clubs'
              : org.kind === 'museum'
                ? 'museum'
                : org.kind === 'business'
                  ? 'people'
                  : 'city';
          return { item, body, source, sourceName: org.name };
        }
        return {
          item,
          body,
          source: friendSet.has(item.record.author) ? 'friends' : 'people',
          sourceName: friendSet.has(item.record.author) ? 'kámoš' : 'člověk z dema',
        };
      })
      .sort((a, b) => a.body.startsAt.localeCompare(b.body.startsAt));
  }, [list.items, beroun, kd, friends]);

  return { events, loaded: list.loaded, error: list.error, reload: list.reload };
}

export interface Going {
  friends: { identity: string; nickname: string | null }[];
  others: number;
  me: boolean;
}

/** Who goes: friends by name, others as a number. Follows live changes of attendance. */
export function useGoing(event: string | null): { going: Going | null; reload: () => void } {
  const { identity } = useIdentity();
  const [going, setGoing] = useState<Going | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!event) return;
    let active = true;
    void (async () => {
      const headers: Record<string, string> = {};
      if (identity) {
        const auth = await sessionAuth();
        if (auth) headers.Authorization = auth;
      }
      const res = await fetch(`/api/calendar/events/${event}/going`, {
        credentials: 'same-origin',
        headers,
      });
      if (res.ok && active) setGoing((await res.json()) as Going);
    })().catch(() => undefined);
    return () => {
      active = false;
    };
  }, [event, identity, tick]);

  useEffect(() => {
    if (!event || !identity) return;
    let timer: number | undefined;
    const stop = subscribeRecords(identity, (item) => {
      if (item.record.$type !== RecordTypes.attendance.type) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setTick((n) => n + 1), 150);
    });
    return () => {
      window.clearTimeout(timer);
      stop();
    };
  }, [event, identity]);

  return { going, reload: () => setTick((n) => n + 1) };
}

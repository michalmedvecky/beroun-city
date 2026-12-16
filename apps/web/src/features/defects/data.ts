import { RecordTypes, type BodyOf, type RecordItem } from '@beroun/records';
import { useEffect, useMemo, useState } from 'react';
import { useDemoState } from '../../demo/DemoState';
import { recordsClient } from '../../records/client';
import { listenShared, useSharedRecords } from '../today/live';
import type { DefectState } from './kinds';

export interface Defect {
  hash: string;
  body: BodyOf<'defect'>;
  author: string;
  reportedAt: string;
  state: DefectState;
  /** Public reply of the latest status, if any. */
  reply?: string;
  repliedAt?: string;
  institution?: string;
}

/** Defects with their latest state, live. Both lists follow new records over SSE. */
export function useDefects(): { defects: Defect[]; error: string | null } {
  const { instance } = useDemoState();
  const defects = useSharedRecords(RecordTypes.defect.type, instance, 200);
  const statuses = useSharedRecords(RecordTypes.defectStatus.type, instance, 200);

  const list = useMemo(() => {
    const latest = new Map<string, RecordItem>();
    for (const item of statuses.items) {
      const body = item.record.body as BodyOf<'defectStatus'>;
      const current = latest.get(body.defect);
      if (!current || current.record.createdAt < item.record.createdAt)
        latest.set(body.defect, item);
    }
    return defects.items.map((item): Defect => {
      const body = item.record.body as BodyOf<'defect'>;
      const status = latest.get(item.hash);
      const statusBody = status?.record.body as BodyOf<'defectStatus'> | undefined;
      return {
        hash: item.hash,
        body,
        author: item.record.author,
        reportedAt: item.record.createdAt,
        state: statusBody?.status ?? 'reported',
        reply: statusBody?.text,
        repliedAt: status?.record.createdAt,
        institution: status?.record.actingFor ?? undefined,
      };
    });
  }, [defects.items, statuses.items]);

  return { defects: list, error: defects.error ?? statuses.error };
}

/** "Taky mi to vadí" reactions to one defect, live. */
export function useDefectReactions(hash: string | null, instance: string): RecordItem[] {
  const [state, setState] = useState<{ hash: string | null; items: RecordItem[] }>({
    hash: null,
    items: [],
  });
  useEffect(() => {
    if (!hash) return;
    let active = true;
    const type = RecordTypes.reaction.type;
    const metoo = (item: RecordItem) => (item.record.body as BodyOf<'reaction'>).value === 'metoo';
    recordsClient
      .query({ type, subject: hash, limit: 200 })
      .then(
        (page) =>
          active &&
          setState((current) => {
            const base = current.hash === hash ? current.items : [];
            const seen = new Set(base.map((i) => i.hash));
            return {
              hash,
              items: [...base, ...page.items.filter((i) => metoo(i) && !seen.has(i.hash))],
            };
          }),
      )
      .catch(() => undefined);
    const stop = listenShared(instance, false, (item) => {
      if (item.record.$type !== type) return;
      if ((item.record.body as BodyOf<'reaction'>).subject !== hash || !metoo(item)) return;
      setState((current) => {
        const base = current.hash === hash ? current.items : [];
        return { hash, items: base.some((i) => i.hash === item.hash) ? base : [item, ...base] };
      });
    });
    return () => {
      active = false;
      stop();
    };
  }, [hash, instance]);
  return state.hash === hash ? state.items : [];
}

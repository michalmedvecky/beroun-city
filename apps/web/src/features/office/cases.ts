import { RecordTypes, type BodyOf, type RecordItem } from '@beroun/records';
import { useEffect, useMemo, useState } from 'react';
import { recordsClient } from '../../records/client';
import { useIdentity } from '../../identity/useIdentity';
import type { Message } from '../messages/data';

export interface CaseView {
  /** Hash of the first record: the id of the case. */
  id: string;
  institution: string;
  topic: string;
  status: 'open' | 'closed';
  /** The citizen who opened it. */
  author: string;
  assignee: string | null;
  openedAt: string;
  updatedAt: string;
  /** When the closed case disappears (30 days after closing), or null. */
  goneAt: string | null;
}

/** Cases from the records: the first record opens, later ones change the state. The latest wins. */
export function groupCases(items: readonly RecordItem[]): CaseView[] {
  const type = RecordTypes.case.type;
  const roots = new Map<string, RecordItem>();
  const updates = new Map<string, RecordItem[]>();
  for (const item of items) {
    if (item.record.$type !== type) continue;
    const body = item.record.body as BodyOf<'case'>;
    if (body.case) updates.set(body.case, [...(updates.get(body.case) ?? []), item]);
    else roots.set(item.hash, item);
  }
  const views: CaseView[] = [];
  for (const [hash, root] of roots) {
    const rootBody = root.record.body as BodyOf<'case'>;
    const chain = [root, ...(updates.get(hash) ?? [])].sort(
      (a, b) => a.receivedAt.localeCompare(b.receivedAt) || a.hash.localeCompare(b.hash),
    );
    const latest = chain[chain.length - 1] as RecordItem;
    const latestBody = latest.record.body as BodyOf<'case'>;
    const assigned = [...chain].reverse().find((i) => (i.record.body as BodyOf<'case'>).assignee);
    views.push({
      id: hash,
      institution: rootBody.institution,
      topic: rootBody.topic,
      status: latestBody.status,
      author: root.record.author,
      assignee: assigned ? ((assigned.record.body as BodyOf<'case'>).assignee ?? null) : null,
      openedAt: root.receivedAt,
      updatedAt: latest.receivedAt,
      goneAt: latestBody.status === 'closed' ? latest.record.expiresAt : null,
    });
  }
  return views.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Cases I may read (my own, and those of institutions I am a member of), live. */
export function useCases() {
  const { identity, status } = useIdentity();
  const scope = useMemo(() => ({}), [identity, status]); // eslint-disable-line react-hooks/exhaustive-deps
  const [state, setState] = useState<{ scope: object; items: RecordItem[]; loaded: boolean }>({
    scope,
    items: [],
    loaded: false,
  });
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (status !== 'ready' || !identity) return;
    let active = true;
    const update = (incoming: RecordItem[], loaded?: boolean) =>
      setState((current) => {
        const base = current.scope === scope ? current : { scope, items: [], loaded: false };
        const seen = new Set(base.items.map((i) => i.hash));
        const fresh = incoming.filter((i) => !seen.has(i.hash));
        return {
          scope,
          items: fresh.length ? [...base.items, ...fresh] : base.items,
          loaded: loaded ?? base.loaded,
        };
      });
    recordsClient
      .query({ type: RecordTypes.case.type, limit: 200 })
      .then((page) => active && update(page.items, true))
      .catch(() => active && update([], true));
    const stop = recordsClient.subscribe({ type: RecordTypes.case.type, private: true }, (item) =>
      update([item]),
    );
    return () => {
      active = false;
      stop();
    };
  }, [identity, status, scope]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const current = state.scope === scope ? state : { items: [] as RecordItem[], loaded: false };
  const cases = useMemo(
    () =>
      groupCases(
        current.items.filter((i) => !i.record.expiresAt || Date.parse(i.record.expiresAt) > now),
      ).filter((c) => !c.goneAt || Date.parse(c.goneAt) > now),
    [current.items, now],
  );
  return { cases, loaded: current.loaded };
}

/** Did this message belong to the case? New cases use `case:<hash>`, seeded ones have older names. */
export function belongsToCase(message: Message, kase: CaseView): boolean {
  if (message.conversation === `case:${kase.id}`) return true;
  if (!message.conversation.startsWith('case-')) return false;
  const fromCitizen = message.author === kase.author && message.audience.includes(kase.institution);
  const fromOffice =
    message.actingFor === kase.institution && message.audience.includes(kase.author);
  return fromCitizen || fromOffice;
}

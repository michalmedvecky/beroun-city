import { RecordTypes, type RecordItem, type RecordTypeKey } from '@beroun/records';
import { useCallback, useEffect, useState } from 'react';
import { useDemoState } from '../../demo/DemoState';
import { useIdentity } from '../../identity/useIdentity';
import { recordsClient } from '../../records/client';
import { listenShared } from '../today/live';

/**
 * My own non-public records of one type (tickets, payments, cards): read with a
 * signed request, so only the author gets them, and followed live.
 */
export function useMyRecords(typeKey: RecordTypeKey) {
  const { identity, status } = useIdentity();
  const { instance } = useDemoState();
  const type = RecordTypes[typeKey].type;
  // The list belongs to the identity and instance it was read for; a switch of role shows an empty one at once.
  const scope = `${identity}|${instance}|${type}`;
  const [state, setState] = useState<{ scope: string; items: RecordItem[]; loaded: boolean }>({
    scope: '',
    items: [],
    loaded: false,
  });

  const merge = useCallback((incoming: RecordItem[], forScope: string, loaded = false) => {
    setState((current) => {
      const base =
        current.scope === forScope ? current : { scope: forScope, items: [], loaded: false };
      const seen = new Set(base.items.map((i) => i.hash));
      const fresh = incoming.filter((i) => !seen.has(i.hash));
      return {
        scope: forScope,
        items: fresh.length ? [...fresh, ...base.items] : base.items,
        loaded: base.loaded || loaded,
      };
    });
  }, []);

  useEffect(() => {
    if (!identity || status !== 'ready') return;
    let active = true;
    recordsClient
      .query({ type, author: identity, instance, limit: 200 })
      .then((page) => active && merge(page.items, scope, true))
      .catch(() => active && merge([], scope, true));
    const stop = listenShared(instance, true, (item) => {
      if (item.record.$type === type && item.record.author === identity) merge([item], scope);
    });
    return () => {
      active = false;
      stop();
    };
  }, [identity, status, instance, type, scope, merge]);

  const mine = state.scope === scope;
  return {
    items: mine ? state.items : [],
    loaded: mine && state.loaded,
    add: (item: RecordItem) => merge([item], scope),
  };
}

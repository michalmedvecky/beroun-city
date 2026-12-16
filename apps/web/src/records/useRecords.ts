import type { BodyOf, QueryResult, RecordItem, RecordQuery, RecordTypeKey } from '@beroun/records';
import { VISIBILITY_LABELS } from '@beroun/records';
import type { CreateOptions, StreamFilter } from '@beroun/records/client';
import { useXRayReport } from '@beroun/ui';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDemoState } from '../demo/DemoState';
import { recordsClient, setIdentityInstance } from './client';

function describeSigner(item: RecordItem): string {
  const key = item.record.deviceKey;
  return `klíč zařízení ${key.slice(0, 16)}…${key.slice(-6)} identity ${item.record.author}`;
}

/**
 * Records in React. `create` signs with the device key, sends the record and
 * hands it to the x-ray of the screen shown now. The instance defaults to the
 * one chosen in the switcher.
 */
export function useRecords() {
  const { instance } = useDemoState();
  const report = useXRayReport();
  useEffect(() => setIdentityInstance(instance), [instance]);

  const create = useCallback(
    async <K extends RecordTypeKey>(
      typeKey: K,
      body: BodyOf<K>,
      options: Partial<CreateOptions> = {},
    ) => {
      const item = await recordsClient.create(typeKey, body, { instance, ...options });
      report({
        action: 'created',
        type: item.record.$type,
        record: {
          otisk: item.hash,
          instance: item.instanceName,
          viditelnost: VISIBILITY_LABELS[item.record.visibility],
          prijato: item.receivedAt,
          vSeznamu: item.validFrom ?? 'čeká na nejbližší seznam (do minuty)',
          zaznam: item.record,
        },
        signedBy: describeSigner(item),
      });
      return item;
    },
    [instance, report],
  );

  const query = useCallback((q: RecordQuery = {}) => recordsClient.query(q), []);

  return useMemo(
    () => ({ create, query, instance, client: recordsClient }),
    [create, query, instance],
  );
}

/**
 * A live list: first page from the server, then new records over SSE.
 * Expired records drop out when the list is reloaded.
 */
export function useLiveRecords(query: RecordQuery & StreamFilter) {
  const [items, setItems] = useState<RecordItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify(query);

  useEffect(() => {
    const q = JSON.parse(key) as RecordQuery & StreamFilter;
    let active = true;
    recordsClient
      .query(q)
      .then((page: QueryResult) => {
        if (!active) return;
        setItems((current) => merge(page.items, current));
      })
      .catch((e: unknown) => active && setError(e instanceof Error ? e.message : String(e)));
    const stop = recordsClient.subscribe({ type: q.type, instance: q.instance }, (item) => {
      setItems((current) => merge([item], current));
    });
    return () => {
      active = false;
      stop();
    };
  }, [key]);

  return { items, error };
}

function merge(incoming: RecordItem[], current: RecordItem[]): RecordItem[] {
  const seen = new Set(current.map((i) => i.hash));
  const fresh = incoming.filter((i) => !seen.has(i.hash));
  const all = [...fresh, ...current];
  all.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  return all.slice(0, 200);
}

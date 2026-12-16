import { useEffect, useSyncExternalStore } from 'react';
import { useDemoState } from '../demo/DemoState';
import { identityStore, tierIn, type IdentitySnapshot } from './store';
import type { Tier } from '../demo/audience';

export interface IdentityView extends IdentitySnapshot {
  /** Tier in the instance chosen in the switcher. */
  tier: Tier;
  instance: string;
  refresh: () => Promise<void>;
}

/** The identity that signs now, with its tier in the chosen instance. */
export function useIdentity(): IdentityView {
  const snapshot = useSyncExternalStore(identityStore.subscribe, identityStore.getSnapshot);
  const { instance } = useDemoState();
  return {
    ...snapshot,
    tier: tierIn(snapshot, instance),
    instance,
    refresh: () => identityStore.refresh(),
  };
}

/**
 * Keeps the identity store in step with the role chosen in the switcher and
 * makes the identity right after the demo is opened. Rendered once, inside the
 * access gate (the identity needs the server).
 */
export function IdentityRuntime() {
  const { roleId } = useDemoState();
  useEffect(() => {
    identityStore.setRole(roleId).catch(() => undefined);
  }, [roleId]);
  return null;
}

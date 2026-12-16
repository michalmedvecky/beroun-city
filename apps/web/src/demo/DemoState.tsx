import { applyTheme, isTheme, type Theme } from '@beroun/ui/theme';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { Tier } from './audience';
import { isInstanceId, type InstanceId } from './instances';
import { roleById } from './roles';
import { identityStore, tierIn } from '../identity/store';
import { readStored, writeStored } from './storage';

const KEYS = {
  theme: 'beroun.theme',
  instance: 'beroun.instance',
  role: 'beroun.role',
} as const;

export interface DemoState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  instance: InstanceId;
  setInstance: (instance: InstanceId) => void;
  roleId: string;
  setRoleId: (roleId: string) => void;
  /** Tier of the current identity in the chosen instance (from the server, package 03). */
  tier: Tier;
}

const DemoStateContext = createContext<DemoState | null>(null);

function initialTheme(): Theme {
  const stored = readStored(KEYS.theme);
  return isTheme(stored) ? stored : 'classic';
}

function initialInstance(): InstanceId {
  const stored = readStored(KEYS.instance);
  return isInstanceId(stored) ? stored : 'beroun';
}

function initialRole(): string {
  return roleById(readStored(KEYS.role) ?? 'own').id;
}

/** Theme, instance and role: client state shared by all four surfaces. */
export function DemoStateProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [instance, setInstance] = useState<InstanceId>(initialInstance);
  const [roleId, setRoleId] = useState<string>(initialRole);
  const identity = useSyncExternalStore(identityStore.subscribe, identityStore.getSnapshot);
  const tier = tierIn(identity, instance);

  useEffect(() => {
    applyTheme(theme);
    writeStored(KEYS.theme, theme);
  }, [theme]);
  useEffect(() => writeStored(KEYS.instance, instance), [instance]);
  useEffect(() => writeStored(KEYS.role, roleId), [roleId]);

  const value = useMemo<DemoState>(
    () => ({ theme, setTheme, instance, setInstance, roleId, setRoleId, tier }),
    [theme, instance, roleId, tier],
  );
  return <DemoStateContext.Provider value={value}>{children}</DemoStateContext.Provider>;
}

export function useDemoState(): DemoState {
  const state = useContext(DemoStateContext);
  if (!state) throw new Error('useDemoState must be used inside <DemoStateProvider>.');
  return state;
}

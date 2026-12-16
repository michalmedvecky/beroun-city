import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { XRayDescription, XRayRecordReport } from './types';

interface XRayState {
  /** Description of the screen on top, or the surface fallback. */
  current: XRayDescription;
  /** Last record per description id. */
  reports: Readonly<Record<string, XRayRecordReport>>;
  isOpen: boolean;
  open: () => void;
  close: () => void;
  push: (description: XRayDescription) => () => void;
  report: (descriptionId: string, report: Omit<XRayRecordReport, 'at'> & { at?: string }) => void;
}

const XRayContext = createContext<XRayState | null>(null);

export interface XRayProviderProps {
  /** Shown when no screen has registered its own description. */
  fallback: XRayDescription;
  children: ReactNode;
}

export function XRayProvider({ fallback, children }: XRayProviderProps) {
  const [stack, setStack] = useState<XRayDescription[]>([]);
  const [reports, setReports] = useState<Record<string, XRayRecordReport>>({});
  const [isOpen, setOpen] = useState(false);

  const push = useCallback((description: XRayDescription) => {
    setStack((current) => [...current, description]);
    return () => {
      setStack((current) => {
        const index = current.lastIndexOf(description);
        return index === -1 ? current : [...current.slice(0, index), ...current.slice(index + 1)];
      });
    };
  }, []);

  const report = useCallback<XRayState['report']>((descriptionId, next) => {
    setReports((current) => ({
      ...current,
      [descriptionId]: { ...next, at: next.at ?? new Date().toISOString() },
    }));
  }, []);

  const value = useMemo<XRayState>(
    () => ({
      current: stack.at(-1) ?? fallback,
      reports,
      isOpen,
      open: () => setOpen(true),
      close: () => setOpen(false),
      push,
      report,
    }),
    [stack, fallback, reports, isOpen, push, report],
  );

  return <XRayContext.Provider value={value}>{children}</XRayContext.Provider>;
}

function useXRayState(): XRayState {
  const state = useContext(XRayContext);
  if (!state) throw new Error('X-ray hooks must be used inside <XRayProvider>.');
  return state;
}

/** Internal: the panel and button read the whole state. */
export const useXRayInternal = useXRayState;

/**
 * Declares which x-ray description belongs to the screen that is shown now.
 * Returns `reportRecord`, which hands the last created or read record to the x-ray.
 * Pass a description defined once at module level, not a new object per render.
 */
export function useXRayScreen(description: XRayDescription) {
  const { push, report } = useXRayState();
  useEffect(() => push(description), [push, description]);
  const reportRecord = useCallback(
    (next: Omit<XRayRecordReport, 'at'> & { at?: string }) => report(description.id, next),
    [report, description.id],
  );
  return { reportRecord };
}

/**
 * Hands a record to the x-ray of the screen shown now. For shared code such as
 * the records client (package 02), which does not know which screen called it.
 */
export function useXRayReport() {
  const { report, current } = useXRayState();
  return useCallback(
    (next: Omit<XRayRecordReport, 'at'> & { at?: string }) => report(current.id, next),
    [report, current.id],
  );
}

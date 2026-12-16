import { useEffect, useRef, useState, type ReactNode } from 'react';
import { checkAccess, submitCode, takeCodeFromUrl } from './accessClient';
import { EntryPage } from './EntryPage';

type GateState =
  | { status: 'checking' }
  | { status: 'inside'; offline: boolean }
  | { status: 'outside'; message?: string };

/**
 * Nothing but the entry page is shown without a valid code. A code in the
 * link (`?kod=...`) lets people in without typing and is removed from the URL.
 */
/** Decides once per page load whether this device is inside. */
async function resolveAccess(): Promise<GateState> {
  const { code, cleanUrl } = takeCodeFromUrl(window.location.href);
  if (code) {
    // Keep the code out of history, screenshots and shared links.
    window.history.replaceState(window.history.state, '', cleanUrl);
    const result = await submitCode(code);
    if (result === 'granted') return { status: 'inside', offline: false };
    if (result === 'wrong') {
      return { status: 'outside', message: 'Kód z odkazu nesedí. Zkus ho napsat ručně.' };
    }
  }
  const check = await checkAccess();
  return check === 'denied'
    ? { status: 'outside' }
    : { status: 'inside', offline: check === 'offline' };
}

export function AccessGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GateState>({ status: 'checking' });
  // Effects may run twice (React strict mode); the check must run only once.
  const pending = useRef<Promise<GateState> | null>(null);

  useEffect(() => {
    let active = true;
    pending.current ??= resolveAccess();
    void pending.current.then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, []);

  if (state.status === 'checking') {
    return (
      <p role="status" className="visually-hidden">
        Načítám…
      </p>
    );
  }
  if (state.status === 'outside') {
    return (
      <EntryPage
        initialMessage={state.message}
        onEntered={() => setState({ status: 'inside', offline: false })}
      />
    );
  }
  return <>{children}</>;
}

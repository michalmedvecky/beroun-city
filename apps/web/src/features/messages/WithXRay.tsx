import { useXRayScreen, type XRayDescription } from '@beroun/ui';
import { useEffect, useState, type ReactNode } from 'react';

function Declare({ description }: { description: XRayDescription }) {
  useXRayScreen(description);
  return null;
}

/**
 * Shows a screen with its own x-ray. The description is declared one tick
 * after the screen, so it lands above the description of the whole feature.
 */
export function WithXRay({
  description,
  children,
}: {
  description: XRayDescription;
  children: ReactNode;
}) {
  const [declared, setDeclared] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setDeclared(true), 0);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <>
      {children}
      {declared ? <Declare description={description} /> : null}
    </>
  );
}

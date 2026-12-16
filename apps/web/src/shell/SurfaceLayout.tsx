import { DemoBanner, XRayPanel, XRayProvider, type XRayDescription } from '@beroun/ui';
import type { ReactNode } from 'react';
import { SurfaceNav } from './SurfaceNav';

/** Frame of every surface: the demo banner with surface switching, and the x-ray. */
export function SurfaceLayout({ xray, children }: { xray: XRayDescription; children: ReactNode }) {
  return (
    <XRayProvider fallback={xray}>
      <DemoBanner>
        <SurfaceNav />
      </DemoBanner>
      {children}
      <XRayPanel />
    </XRayProvider>
  );
}

import { useXRayScreen } from '@beroun/ui';
import { Route, Routes } from 'react-router';
import { DisplayScreen } from '../../features/presentation/Display';
import { PreflightScreen, PresenterScreen } from '../../features/presentation/Presenter';
import { preflightXRay, presenterXRay } from '../../features/presentation/xray';
import { SurfaceLayout } from '../../shell/SurfaceLayout';
import { displaySurfaceXRay } from '../../xray/surfaces';

function Presenter() {
  useXRayScreen(presenterXRay);
  return <PresenterScreen />;
}

function Preflight() {
  useXRayScreen(preflightXRay);
  return <PreflightScreen />;
}

/**
 * `/displej`: the projector and the shop window (package 14).
 * `/displej/ovladani` is the presenter's hidden control page, `/displej/kontrola` the check.
 */
export default function DisplaySurface() {
  return (
    <SurfaceLayout xray={displaySurfaceXRay}>
      <Routes>
        <Route index element={<DisplayScreen />} />
        <Route path="ovladani" element={<Presenter />} />
        <Route path="kontrola" element={<Preflight />} />
        <Route path="*" element={<DisplayScreen />} />
      </Routes>
    </SurfaceLayout>
  );
}

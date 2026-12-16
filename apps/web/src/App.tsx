import { ToastProvider } from '@beroun/ui';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { AccessGate } from './access/AccessGate';
import { DemoStateProvider } from './demo/DemoState';
import { IdentityRuntime } from './identity/useIdentity';
import { PresentationRuntime } from './features/presentation/pulse';

const WebSurface = lazy(() => import('./surfaces/web/WebSurface'));
const AppSurface = lazy(() => import('./surfaces/app/AppSurface'));
const GuideSurface = lazy(() => import('./surfaces/guide/GuideSurface'));
const DisplaySurface = lazy(() => import('./surfaces/display/DisplaySurface'));

export function App() {
  return (
    <DemoStateProvider>
      <ToastProvider>
        <AccessGate>
          <IdentityRuntime />
          <PresentationRuntime />
          <BrowserRouter>
            <Suspense fallback={null}>
              <Routes>
                <Route path="/" element={<WebSurface />} />
                <Route path="/app/*" element={<AppSurface />} />
                <Route path="/pruvodce/*" element={<GuideSurface />} />
                <Route path="/displej/*" element={<DisplaySurface />} />
                <Route path="*" element={<WebSurface />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AccessGate>
      </ToastProvider>
    </DemoStateProvider>
  );
}

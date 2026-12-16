import GuideApp from '../../features/guide/GuideApp';
import { SurfaceLayout } from '../../shell/SurfaceLayout';
import { guideSurfaceXRay } from '../../xray/surfaces';

/** `/pruvodce`: tourist guide to the whole district (package 11, `features/guide`). */
export default function GuideSurface() {
  return (
    <SurfaceLayout xray={guideSurfaceXRay}>
      <GuideApp />
    </SurfaceLayout>
  );
}

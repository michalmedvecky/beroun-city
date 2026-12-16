import { SurfaceLayout } from '../../shell/SurfaceLayout';
import { CityWeb } from '../../features/cityweb/CityWeb';
import { cityWebXRay } from '../../features/cityweb/xray';

/** `/`: the new face of the city website (package 13). */
export default function WebSurface() {
  return (
    <SurfaceLayout xray={cityWebXRay}>
      <CityWeb />
    </SurfaceLayout>
  );
}

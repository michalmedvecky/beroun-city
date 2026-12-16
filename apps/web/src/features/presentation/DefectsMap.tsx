import { useMemo } from 'react';
import { useDefects } from '../defects/data';
import { MapView } from '../defects/MapView';
import { STATE_LABELS, kindLabel } from '../defects/kinds';
import type { DisplayEvent } from './api';
import styles from './presentation.module.css';

/** Public map of defects on the display; the newest report is highlighted. */
export default function DefectsMap({ highlight }: { highlight: DisplayEvent | null }) {
  const { defects } = useDefects();
  const pins = useMemo(
    () =>
      defects.map((defect) => ({
        id: defect.hash,
        lat: defect.body.location.lat,
        lon: defect.body.location.lon,
        state: defect.state,
        label: `${kindLabel(defect.body.kind)}, ${STATE_LABELS[defect.state]}`,
      })),
    [defects],
  );
  const newest = highlight
    ? defects.find(
        (d) =>
          highlight.lat !== undefined &&
          Math.abs(d.body.location.lat / 1e6 - highlight.lat) < 1e-6 &&
          Math.abs(d.body.location.lon / 1e6 - (highlight.lon ?? 0)) < 1e-6,
      )
    : undefined;
  return (
    <div className={styles.map}>
      <h2 className={styles.sceneTitle}>Závady na mapě ({defects.length})</h2>
      <MapView pins={pins} selectedId={newest?.hash ?? null} label="Mapa nahlášených závad" />
    </div>
  );
}

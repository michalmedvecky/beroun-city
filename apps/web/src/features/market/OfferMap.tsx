/**
 * A plain map of offers: every offer is the 300 × 300 m square it really
 * covers, the reader is a dot. There are no map tiles in the demo (they would
 * need a third-party server and a change of the security policy), so the
 * background is empty and the scale is drawn.
 */
import { COARSE_LAT_STEP, COARSE_LON_STEP, type Point } from '@beroun/records';
import { useMemo } from 'react';
import { kindInfo, type OfferView } from './domain';
import styles from './market.module.css';

const METERS_PER_DEG_LAT = 111_320;
const SIZE = 400;

interface Props {
  offers: readonly OfferView[];
  reader: Point | null;
  selected?: string | null;
  onSelect: (hash: string) => void;
}

function project(origin: Point, point: Point, scale: number) {
  const latMeters = METERS_PER_DEG_LAT;
  const lonMeters = METERS_PER_DEG_LAT * Math.cos((origin.lat / 1e6) * (Math.PI / 180));
  return {
    x: SIZE / 2 + ((point.lon - origin.lon) / 1e6) * lonMeters * scale,
    y: SIZE / 2 - ((point.lat - origin.lat) / 1e6) * latMeters * scale,
  };
}

export function OfferMap({ offers, reader, selected, onSelect }: Props) {
  const { origin, scale, rings } = useMemo(() => {
    const center: Point =
      reader ??
      (offers.length
        ? {
            lat: Math.round(offers.reduce((sum, o) => sum + o.body.area.lat, 0) / offers.length),
            lon: Math.round(offers.reduce((sum, o) => sum + o.body.area.lon, 0) / offers.length),
          }
        : { lat: 49_963_900, lon: 14_072_200 });
    const lonMeters = METERS_PER_DEG_LAT * Math.cos((center.lat / 1e6) * (Math.PI / 180));
    const reach = Math.max(
      600,
      ...offers.slice(0, 40).map((o) => {
        const dx = ((o.body.area.lon - center.lon) / 1e6) * lonMeters;
        const dy = ((o.body.area.lat - center.lat) / 1e6) * METERS_PER_DEG_LAT;
        return Math.hypot(dx, dy) + 200;
      }),
    );
    const fitted = Math.min(reach, 12_000);
    const step = fitted > 6000 ? 5000 : fitted > 2500 ? 2000 : fitted > 1200 ? 1000 : 500;
    return {
      origin: center,
      scale: (SIZE / 2 - 12) / fitted,
      rings: [step, step * 2].filter((r) => r <= fitted * 1.2),
    };
  }, [offers, reader]);

  const squareW =
    (COARSE_LON_STEP / 1e6) *
    METERS_PER_DEG_LAT *
    Math.cos((origin.lat / 1e6) * (Math.PI / 180)) *
    scale;
  const squareH = (COARSE_LAT_STEP / 1e6) * METERS_PER_DEG_LAT * scale;
  const size = Math.max(squareW, squareH, 14);

  return (
    <div>
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className={styles.map}
        role="group"
        aria-label="Mapa nabídek. Každá nabídka je čtverec asi 300 na 300 metrů."
        data-testid="offer-map"
      >
        {rings.map((r) => (
          <g key={r}>
            <circle cx={SIZE / 2} cy={SIZE / 2} r={r * scale} className={styles.mapRing} />
            <text x={SIZE / 2 + 4} y={SIZE / 2 - r * scale - 3} className={styles.mapLabel}>
              {r >= 1000 ? `${r / 1000} km` : `${r} m`}
            </text>
          </g>
        ))}
        {offers.map((offer) => {
          const { x, y } = project(origin, offer.body.area, scale);
          const info = kindInfo(offer.body.kind);
          return (
            <g key={offer.hash}>
              <rect
                x={x - size / 2}
                y={y - size / 2}
                width={size}
                height={size}
                rx={3}
                className={styles.mapSquare}
                data-selected={selected === offer.hash}
                tabIndex={0}
                role="button"
                aria-label={`${info.label}: ${offer.body.title}`}
                onClick={() => onSelect(offer.hash)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelect(offer.hash);
                  }
                }}
              />
              <text x={x} y={y + 5} textAnchor="middle" className={styles.mapText}>
                {info.icon}
              </text>
            </g>
          );
        })}
        {reader ? (
          <circle cx={SIZE / 2} cy={SIZE / 2} r={7} className={styles.mapMe}>
            <title>Tvoje poloha (zůstává v telefonu)</title>
          </circle>
        ) : null}
      </svg>
      <p className={styles.meta}>
        Čtverec je skutečná velikost veřejného místa nabídky (asi 300 × 300 m). Podklad mapy v demu
        chybí.
      </p>
    </div>
  );
}

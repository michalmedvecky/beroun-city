import { useEffect, useId, useState } from 'react';
import { demoNow } from '../features/today/clock';
import styles from './Landscape.module.css';
import type topoData from './terrain/topo.json';
import { useVisual } from './useVisual';

/**
 * Beroun as a contour map of the valley where the Litavka meets the Berounka,
 * north up, in true scale. Nothing is drawn by hand: tools/terrain computes the
 * contour lines every 5 m from the laser-scanned terrain of ČÚZK (DMR 5G). Each
 * height band has its own tint, from the river floor to the wooded ridges. The
 * colours follow the time of day; the picture theme is always the night.
 */
export type Mood = 'morning' | 'day' | 'dusk' | 'night';

interface Palette {
  /** Tint of the lowest band, the river floor. */
  low: string;
  /** Tint of the highest band. */
  high: string;
  /** Colour of the contour lines. */
  line: string;
}

/* Colours of the picture itself, like the pixels of a print: not theme tokens. */
const PALETTES: Record<Mood, Palette> = {
  morning: { low: '#2f6a66', high: '#ead9bd', line: '#fffaf0' },
  day: { low: '#28655e', high: '#cfe3dc', line: '#ffffff' },
  dusk: { low: '#1d3c46', high: '#e9a873', line: '#fff3e0' },
  night: { low: '#061514', high: '#1f4a45', line: '#7fe3d5' },
};

/** Bands up to this height turn to water when the river is high. */
const FLOOD_HEIGHT = 220;
const FLOOD_TINT = '#35c2b0';

function mix(a: string, b: string, t: number): string {
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  let out = '#';
  for (let i = 0; i < 3; i += 1) {
    out += Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t)
      .toString(16)
      .padStart(2, '0');
  }
  return out;
}

type Topo = typeof topoData;

/* The contours are large (about 130 kB compressed), so they load on first use
   and stay in memory; the page shows the river floor colour until then. */
let loaded: Topo | undefined;
let loading: Promise<Topo> | undefined;

function loadTopo(): Promise<Topo> {
  loading ??= import('./terrain/topo.json').then((m) => {
    loaded = m.default;
    return loaded;
  });
  return loading;
}

function useTopo(): Topo | undefined {
  const [topo, setTopo] = useState(loaded);
  useEffect(() => {
    if (topo) return;
    let alive = true;
    void loadTopo().then((t) => {
      if (alive) setTopo(t);
    });
    return () => {
      alive = false;
    };
  }, [topo]);
  return topo;
}

/** Position of a height between the lowest and highest band, 0 to 1. */
function share(topo: Topo, height: number): number {
  const lowest = topo.levels[0]?.height ?? 0;
  const highest = topo.levels[topo.levels.length - 1]?.height ?? 1;
  return Math.pow((height - lowest) / (highest - lowest || 1), 0.8);
}

/** The mood for an hour of the day (local time). */
export function moodForHour(hour: number): Mood {
  if (hour >= 6 && hour < 10) return 'morning';
  if (hour >= 10 && hour < 15) return 'day';
  if (hour >= 15 && hour < 18) return 'dusk';
  return 'night';
}

/** The mood now, from the demo clock; it is checked every minute. */
export function useMood(): Mood {
  const visual = useVisual();
  const [hour, setHour] = useState(() => new Date(demoNow()).getHours());
  useEffect(() => {
    const id = window.setInterval(() => setHour(new Date(demoNow()).getHours()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return visual ? 'night' : moodForHour(hour);
}

export const MOOD_LABELS: Record<Mood, string> = {
  morning: 'ráno',
  day: 'den',
  dusk: 'podvečer',
  night: 'noc',
};

/** High water on the Berounka: an active warning or danger alert about the river. */
export function isFloodAlert(alert: { level: string; title: string; text: string }): boolean {
  return (
    alert.level !== 'info' && /hladin|povodň|povodn|Berounk/i.test(`${alert.title} ${alert.text}`)
  );
}

/** Colour of the river floor, for the frame behind the map while it loads or around it. */
export function groundColour(mood: Mood): string {
  return PALETTES[mood].low;
}

export interface LandscapeProps {
  mood?: Mood;
  /** High water: the lowest bands along the river turn to water. */
  flood?: boolean;
  /** Show the names of the square and the hill. */
  labels?: boolean;
  className?: string;
}

export function Landscape({
  mood: forced,
  flood = false,
  labels = false,
  className,
}: LandscapeProps) {
  const auto = useMood();
  const mood = forced ?? auto;
  const p = PALETTES[mood];
  const id = useId().replace(/:/g, '');
  const topo = useTopo();
  if (!topo) {
    return (
      <svg
        className={`${styles.landscape} ${className ?? ''}`}
        role="img"
        aria-label="Vrstevnice Berouna se načítají"
        data-mood={mood}
      >
        <rect width="100%" height="100%" fill={p.low} />
      </svg>
    );
  }
  const square = topo.marks.square;
  const hill = topo.marks.hill;

  return (
    <svg
      className={`${styles.landscape} ${className ?? ''}`}
      viewBox={`0 0 ${topo.width} ${topo.height}`}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={`Vrstevnice Berouna a údolí Berounky z výškopisu ČÚZK, ${MOOD_LABELS[mood]}`}
      data-mood={mood}
      data-flood={flood ? 'true' : undefined}
    >
      <defs>
        <radialGradient id={`vignette${id}`} cx="0.46" cy="0.5" r="0.75">
          <stop offset="0.55" stopColor={p.low} stopOpacity="0" />
          <stop offset="1" stopColor={p.low} stopOpacity="0.55" />
        </radialGradient>
      </defs>
      <rect width={topo.width} height={topo.height} fill={p.low} />
      {topo.levels.map((level) => {
        const tint = mix(p.low, p.high, share(topo, level.height));
        const fill = flood && level.height <= FLOOD_HEIGHT ? mix(FLOOD_TINT, p.low, 0.35) : tint;
        return <path key={level.height} d={level.d} fill={fill} fillRule="evenodd" />;
      })}
      <g fill="none" stroke={p.line}>
        {topo.levels.map((level) => {
          const major = level.height % 25 === 0;
          return (
            <path
              key={level.height}
              d={level.d}
              strokeOpacity={major ? 0.55 : 0.28}
              strokeWidth={major ? 0.6 : 0.35}
            />
          );
        })}
      </g>
      <rect width={topo.width} height={topo.height} fill={`url(#vignette${id})`} />
      <g className={styles.mark}>
        <circle cx={square.x} cy={square.y} r="5" fill="none" stroke={p.line} strokeWidth="0.8" />
        <circle cx={square.x} cy={square.y} r="1.6" fill={p.line} />
      </g>
      {labels && (
        <g className={styles.label} fill={p.line}>
          <text x={square.x + 8} y={square.y + 3}>
            {square.label}
          </text>
          <text x={hill.x - 6} y={hill.y - 10} textAnchor="end">
            {hill.label}
          </text>
        </g>
      )}
    </svg>
  );
}

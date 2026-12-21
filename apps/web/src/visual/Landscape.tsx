import { useEffect, useId, useState } from 'react';
import { demoNow } from '../features/today/clock';
import styles from './Landscape.module.css';
import { useVisual } from './useVisual';

/**
 * The drawn Beroun: Městská hora with its lookout tower, the church of
 * St. James, Plzeňská brána, roofs, limestone cliffs and the Berounka.
 * The sky follows the time of day. The picture theme is always the night.
 */
export type Mood = 'morning' | 'day' | 'dusk' | 'night';
export type Weather = 'clear' | 'snow' | 'rain';

interface Palette {
  sky1: string;
  sky2: string;
  sun: string;
  sunY: number;
  far: string;
  hill: string;
  cliff: string;
  cliffLine: string;
  wall: string;
  roof: string;
  tower: string;
  bank: string;
  water1: string;
  water2: string;
  window: string;
  lit: boolean;
}

/* Colours of the drawing itself, like the pixels of a photo: not theme tokens. */
const PALETTES: Record<Mood, Palette> = {
  morning: {
    sky1: '#bfe3ec',
    sky2: '#fbe6c4',
    sun: '#ffd27a',
    sunY: 96,
    far: '#a7c4c2',
    hill: '#5d8d79',
    cliff: '#e8e1d1',
    cliffLine: '#c9bea8',
    wall: '#f4ede2',
    roof: '#c8643a',
    tower: '#e9dfcf',
    bank: '#3f6f5c',
    water1: '#5aa3a6',
    water2: '#2f7477',
    window: '#5c6a66',
    lit: false,
  },
  day: {
    sky1: '#86cde6',
    sky2: '#e4f4f1',
    sun: '#fff1b8',
    sunY: 60,
    far: '#9dbdbb',
    hill: '#4f8a70',
    cliff: '#ece6d8',
    cliffLine: '#cfc4ae',
    wall: '#f7f1e7',
    roof: '#c45f35',
    tower: '#eee5d6',
    bank: '#36694f',
    water1: '#4fb0ae',
    water2: '#1f6f72',
    window: '#5c6a66',
    lit: false,
  },
  dusk: {
    sky1: '#2f6178',
    sky2: '#f4a259',
    sun: '#ffcf8a',
    sunY: 150,
    far: '#5f7f8c',
    hill: '#2b5a54',
    cliff: '#d6c0a6',
    cliffLine: '#a88d72',
    wall: '#ecd9c2',
    roof: '#9c4526',
    tower: '#e2cdb2',
    bank: '#1d4540',
    water1: '#e8a26a',
    water2: '#1f5a5f',
    window: '#ffd59a',
    lit: true,
  },
  night: {
    sky1: '#06110f',
    sky2: '#14403c',
    sun: '#f3ead2',
    sunY: 62,
    far: '#14403c',
    hill: '#0f302d',
    cliff: '#2c4c48',
    cliffLine: '#20403c',
    wall: '#1b423e',
    roof: '#0d2a27',
    tower: '#24504b',
    bank: '#0a2523',
    water1: '#1c5450',
    water2: '#0b2b29',
    window: '#f4c06a',
    lit: true,
  },
};

/** Houses along the river: x, width, height. */
const HOUSES: readonly (readonly [number, number, number])[] = [
  [0, 40, 34],
  [38, 30, 42],
  [66, 36, 30],
  [150, 28, 38],
  [176, 34, 46],
  [208, 30, 34],
  [236, 40, 28],
  [272, 30, 40],
  [300, 36, 32],
  [334, 40, 38],
];

/** Copies of the town for a wide picture: shift and mirror. The middle one is the original. */
const COPIES: readonly (readonly [number, 1 | -1])[] = [
  [0, -1],
  [0, 1],
  [720, -1],
];
const CENTER: typeof COPIES = [[0, 1]];

/** The mood for an hour of the day (local time). */
export function moodForHour(hour: number): Mood {
  if (hour >= 6 && hour < 10) return 'morning';
  if (hour >= 10 && hour < 15) return 'day';
  if (hour >= 15 && hour < 18) return 'dusk';
  return 'night';
}

/** The mood now, from the demo clock; it changes on the hour. */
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

export interface LandscapeProps {
  /** Height in the drawing's units; the width is always 360 and the picture is cropped from the top. */
  height?: number;
  mood?: Mood;
  weather?: Weather;
  /** High water: the river rises over the bank. */
  flood?: boolean;
  /**
   * For wide screens: the town is drawn three times, the side copies mirrored so
   * the hills join, and the picture stays sharp from a phone up to a projector.
   */
  wide?: boolean;
  className?: string;
}

export function Landscape({
  height = 240,
  mood: forced,
  weather = 'clear',
  flood = false,
  wide = false,
  className,
}: LandscapeProps) {
  const auto = useMood();
  const mood = forced ?? auto;
  const p = PALETTES[mood];
  const id = useId().replace(/:/g, '');
  const top = height - 240;
  const snow = weather === 'snow';
  const waterline = flood ? 200 : 206;
  // The sun and moon stay near the top of the sky; only the dusk sun sits low over the hills.
  const sunY = mood === 'dusk' ? top + p.sunY : Math.min(p.sunY, 40 + top * 0.3);
  const sky = (
    <>
      {mood === 'night' ? (
        <>
          {Array.from({ length: wide ? 90 : 30 }, (_, i) => (
            <circle
              key={i}
              cx={((i * 137) % (wide ? 1080 : 360)) - (wide ? 360 : 0)}
              cy={8 + ((i * 61) % (top + 120))}
              r={i % 5 ? 0.8 : 1.3}
              fill="#fff"
              opacity="0.8"
            />
          ))}
          <circle cx="292" cy={sunY} r="16" fill={p.sun} />
          <circle cx="299" cy={sunY - 5} r="14" fill={p.sky1} opacity="0.9" />
        </>
      ) : weather === 'rain' ? null : (
        <>
          <circle cx="286" cy={sunY} r="34" fill={p.sun} opacity="0.25" />
          <circle cx="286" cy={sunY} r="18" fill={p.sun} />
        </>
      )}
    </>
  );

  return (
    <svg
      className={`${styles.landscape} ${className ?? ''}`}
      viewBox={wide ? `-360 0 1080 ${height}` : `0 0 360 ${height}`}
      preserveAspectRatio="xMidYMax slice"
      role="img"
      aria-label={`Kreslený Beroun, ${MOOD_LABELS[mood]}: Městská hora s rozhlednou, kostel, Plzeňská brána, skály a Berounka`}
      data-mood={mood}
      data-weather={weather}
    >
      <defs>
        <linearGradient id={`sky${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.sky1} />
          <stop offset="1" stopColor={p.sky2} />
        </linearGradient>
        <linearGradient id={`water${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.water1} />
          <stop offset="1" stopColor={p.water2} />
        </linearGradient>
      </defs>
      <rect x={wide ? -360 : 0} width={wide ? 1080 : 360} height={height} fill={`url(#sky${id})`} />
      {sky}
      {(wide ? COPIES : CENTER).map(([shift, flip], copy) => (
        <g key={copy} transform={`translate(${shift} ${top}) scale(${flip} 1)`}>
          <path
            d="M0 150C40 124 80 132 120 120S200 102 240 114S320 98 360 110V240H0Z"
            fill={p.far}
          />
          <path
            d="M232 240L242 152C252 132 268 122 288 120L298 126L312 114C330 112 350 120 360 126V240Z"
            fill={snow ? '#eef0ec' : p.cliff}
          />
          <path
            d="M262 150l-4 40M284 136l-3 54M304 128l2 60M326 122l-2 66M344 126l3 60"
            stroke={p.cliffLine}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path d="M-10 182C26 146 68 118 106 116C146 114 178 146 214 178V240H-10Z" fill={p.hill} />
          {snow ? (
            <path
              d="M40 140C62 124 84 117 106 116C128 115 148 126 166 140"
              fill="none"
              stroke="#fff"
              strokeWidth="5"
              opacity="0.9"
            />
          ) : null}
          {/* Rozhledna na Městské hoře */}
          <rect x="103" y="92" width="6" height="25" fill={p.tower} />
          <path d="M99 94h14l-7-9z" fill={p.roof} />
          <rect x="100" y="98" width="12" height="2" fill={p.tower} />
          {HOUSES.map(([x, w, h]) => {
            const t = 200 - h;
            return (
              <g key={x}>
                <rect x={x} y={t} width={w} height={h} fill={p.wall} />
                <path
                  d={`M${x - 2} ${t}L${x + w / 2} ${t - 14}L${x + w + 2} ${t}Z`}
                  fill={snow ? '#fff' : p.roof}
                />
                {Array.from({ length: Math.floor(w / 12) }, (_, i) => (
                  <rect
                    key={i}
                    x={x + 5 + i * 12}
                    y={t + 9}
                    width="5"
                    height="7"
                    fill={p.window}
                    opacity={p.lit ? 0.95 : 0.5}
                  />
                ))}
              </g>
            );
          })}
          {/* Kostel sv. Jakuba */}
          <rect x="108" y="140" width="18" height="60" fill={p.tower} />
          <path d="M106 141h22l-11-30z" fill={snow ? '#fff' : p.roof} />
          <rect x="114" y="150" width="6" height="9" rx="3" fill={p.window} opacity="0.8" />
          <rect x="96" y="168" width="44" height="32" fill={p.wall} />
          <path d="M93 168h50l-25-14z" fill={snow ? '#fff' : p.roof} />
          {/* Plzeňská brána */}
          <rect x="184" y="118" width="26" height="82" fill={p.tower} />
          <path d="M181 120h32l-16-34z" fill={snow ? '#fff' : p.roof} />
          <path d="M181 120l-4 6M213 120l4 6" stroke={p.roof} strokeWidth="3" />
          <path d="M190 200v-16a7 7 0 0 1 14 0v16z" fill={p.bank} />
          <rect x="193" y="134" width="8" height="10" rx="4" fill={p.window} opacity="0.85" />
          <path
            d="M0 198C80 194 160 202 240 197S320 194 360 198V212H0Z"
            fill={snow ? '#e9eeea' : p.bank}
          />
          <rect y={waterline} width="360" height={240 - waterline} fill={`url(#water${id})`} />
          <g
            className={styles.waves}
            stroke="#fff"
            strokeLinecap="round"
            opacity="0.45"
            strokeWidth="1.6"
            fill="none"
          >
            <path
              d={`M10 ${waterline + 10}h40M120 ${waterline + 8}h60M230 ${waterline + 12}h50M60 ${waterline + 20}h30M170 ${waterline + 22}h70M300 ${waterline + 18}h40`}
            />
          </g>
          {p.lit ? (
            <path
              d={`M196 ${waterline + 4}v20M114 ${waterline + 4}v14`}
              stroke={p.window}
              strokeWidth="3"
              opacity="0.5"
              strokeDasharray="4 4"
            />
          ) : null}
        </g>
      ))}
      {snow ? (
        <g fill="#fff" opacity="0.9" className={styles.snow}>
          {Array.from({ length: wide ? 180 : 60 }, (_, i) => (
            <circle
              key={i}
              cx={((i * 53) % (wide ? 1080 : 360)) - (wide ? 360 : 0)}
              cy={(i * 97) % height}
              r={i % 3 ? 1.6 : 2.4}
            />
          ))}
        </g>
      ) : null}
      {weather === 'rain' ? (
        <g stroke="#e8f0f0" strokeWidth="1.2" opacity="0.6">
          {Array.from({ length: wide ? 150 : 50 }, (_, i) => (
            <path
              key={i}
              d={`M${((i * 41) % (wide ? 1080 : 360)) - (wide ? 360 : 0)} ${(i * 67) % height}l-5 12`}
            />
          ))}
        </g>
      ) : null}
    </svg>
  );
}

/** High water on the Berounka: an active warning or danger alert about the river. */
export function isFloodAlert(alert: { level: string; title: string; text: string }): boolean {
  return (
    alert.level !== 'info' && /hladin|povodň|povodn|Berounk/i.test(`${alert.title} ${alert.text}`)
  );
}

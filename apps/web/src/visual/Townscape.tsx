import { useId } from 'react';
import { type Mood, MOOD_LABELS, useMood } from './mood';
import { AREAS, type Area, LINES, LIT_WINDOWS } from './square';
import styles from './Townscape.module.css';

/**
 * Husovo náměstí with the Plzeňská brána, drawn as a line over watercolour.
 * By day it is ink on paper with soft washes; from late afternoon the sky
 * turns violet and orange and windows light up. The picture theme is always
 * the evening. Lines and areas are in square.ts.
 */

interface Palette {
  /** Background of the frame around the drawing, top to bottom. */
  sky: string;
  /** Text on that background. */
  ink: string;
  line: string;
  areas: Record<Area, string>;
  /** How strongly the areas show. */
  wash: number;
  /** Watercolour edges: the washes run a little past the lines. */
  watercolour: boolean;
  lit?: string;
}

/* Colours of the picture itself, like the pixels of a painting: not theme tokens. */
const WATERCOLOUR: Palette = {
  sky: 'linear-gradient(180deg, #cfe6e8 0%, #fbe6cf 75%, #fbf6ec 100%)',
  ink: '#26332f',
  line: '#2a3b38',
  wash: 0.75,
  watercolour: true,
  areas: {
    hill: '#9cc29a',
    beige: '#efe0c2',
    slavie: '#dfe3e6',
    leftHouse: '#e9b7b0',
    leftRoof: '#c9614a',
    midHouse: '#e8d6b8',
    rightHouse: '#ead8b0',
    gate: '#e8bf6e',
    clock: '#c69a7d',
    roof: '#b9533c',
    lantern: '#e8bf6e',
    arch: '#6d7f86',
    windows: '#8aa5ab',
    dial: '#f3e3b0',
    ground: '#d9cdb6',
  },
};

const EVENING: Palette = {
  sky: 'linear-gradient(180deg, #2a2140 0%, #6b3f6e 45%, #f08a5d 85%, #f6b26b 100%)',
  ink: '#ffe9c7',
  line: '#ffe9c7',
  wash: 1,
  watercolour: false,
  lit: '#ffd27a',
  areas: {
    hill: '#3b3357',
    beige: '#55466a',
    slavie: '#4a3f63',
    leftHouse: '#5d4a6b',
    leftRoof: '#3a2c4a',
    midHouse: '#5d4a6b',
    rightHouse: '#5d4a6b',
    gate: '#8a5a5e',
    clock: '#6b4a5a',
    roof: '#3a2c4a',
    lantern: '#ffd27a',
    arch: '#2a2140',
    windows: '#ffd27a',
    dial: '#ffe9c7',
    ground: '#2a2140',
  },
};

function palette(mood: Mood): Palette {
  return mood === 'dusk' || mood === 'night' ? EVENING : WATERCOLOUR;
}

/** Background and text colour for the frame the drawing sits in. */
export function townscapeFrame(mood: Mood): { background: string; color: string } {
  const p = palette(mood);
  return { background: p.sky, color: p.ink };
}

export const TOWNSCAPE_CREDIT =
  'Kresba podle fotky Husova náměstí, VitVit, Wikimedia Commons, CC BY-SA 4.0';

/**
 * Parts of the drawing. `wide` is the whole scene for the home page: the gate
 * sits at its left, so a narrow screen shows the gate and wide screens add
 * Slavie and the hill. The others are cut-outs for the heads of subpages.
 */
export const TOWNSCAPE_VIEWS = {
  wide: '60 100 940 445',
  gate: '166 96 166 414',
  square: '112 100 408 410',
  hill: '330 116 520 394',
  houses: '0 124 340 386',
} as const;

export type TownscapeView = keyof typeof TOWNSCAPE_VIEWS;

export interface TownscapeProps {
  mood?: Mood;
  /** Which part of the drawing; the whole scene by default. */
  view?: TownscapeView;
  className?: string;
}

export function Townscape({ mood: forced, view = 'wide', className }: TownscapeProps) {
  const auto = useMood();
  const mood = forced ?? auto;
  const p = palette(mood);
  const id = useId().replace(/:/g, '');
  const box = TOWNSCAPE_VIEWS[view];
  const [, , w, h] = box.split(' ').map(Number);
  const cutOut = view !== 'wide';

  return (
    <svg
      className={`${styles.townscape} ${className ?? ''}`}
      viewBox={box}
      preserveAspectRatio={cutOut ? 'xMidYMax meet' : 'xMinYMax slice'}
      style={cutOut ? { aspectRatio: `${w} / ${h}` } : undefined}
      role="img"
      aria-label={`Husovo náměstí s Plzeňskou bránou, kresba, ${MOOD_LABELS[mood]}`}
      data-mood={mood}
    >
      {p.watercolour && (
        <defs>
          <filter id={`wash${id}`}>
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" />
            <feDisplacementMap in="SourceGraphic" scale="9" />
            <feGaussianBlur stdDeviation="0.8" />
          </filter>
        </defs>
      )}
      <g
        opacity={p.wash}
        transform={p.watercolour ? 'translate(3 2)' : undefined}
        filter={p.watercolour ? `url(#wash${id})` : undefined}
      >
        {AREAS.map(([name, d]) => (
          <path key={name} d={d} fill={p.areas[name]} />
        ))}
      </g>
      {p.lit && <path d={LIT_WINDOWS} fill={p.lit} opacity="0.85" />}
      <g fill="none" stroke={p.line} strokeWidth="1.1" strokeLinejoin="round" strokeLinecap="round">
        <path d={LINES.hill} strokeOpacity="0.5" />
        <path d={LINES.ghost} strokeOpacity="0.45" />
        <path d={LINES.windows} strokeOpacity="0.4" />
        <path d={LINES.fine} strokeOpacity="0.55" />
        <path d={LINES.main} />
      </g>
    </svg>
  );
}

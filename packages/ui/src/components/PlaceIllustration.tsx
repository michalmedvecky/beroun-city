import type { ReactNode } from 'react';
import styles from './PlaceIllustration.module.css';
import { cx } from './cx';

/** What the picture shows. Unknown kinds get the landscape. */
export type IllustrationKind =
  | 'castle'
  | 'chateau'
  | 'monastery'
  | 'cave'
  | 'nature'
  | 'trail'
  | 'viewpoint'
  | 'river'
  | 'museum'
  | 'town'
  | 'station'
  | 'cinema'
  | 'craft'
  | 'cycling'
  | 'activity';

type Motif = 'castle' | 'cave' | 'hills' | 'river' | 'building' | 'train' | 'wheel';

const MOTIF: Record<IllustrationKind, Motif> = {
  castle: 'castle',
  chateau: 'castle',
  monastery: 'castle',
  cave: 'cave',
  nature: 'hills',
  trail: 'hills',
  viewpoint: 'hills',
  river: 'river',
  museum: 'building',
  town: 'building',
  cinema: 'building',
  station: 'train',
  craft: 'wheel',
  cycling: 'wheel',
  activity: 'wheel',
};

const SHAPES: Record<Motif, ReactNode> = {
  castle: (
    <>
      <rect x="40" y="52" width="80" height="36" className={styles.main} />
      <rect x="36" y="38" width="16" height="50" className={styles.main} />
      <rect x="108" y="38" width="16" height="50" className={styles.main} />
      <path d="M36 38h4v-5h3v5h3v-5h3v5h3v-5h3v5h0v0z" className={styles.main} />
      <path d="M108 38h4v-5h3v5h3v-5h3v5h3v-5h3v5z" className={styles.main} />
      <path d="M72 88v-14a8 8 0 0 1 16 0v14z" className={styles.accent} />
    </>
  ),
  cave: (
    <>
      <path d="M10 88Q30 30 80 28Q130 30 150 88z" className={styles.main} />
      <path d="M58 88Q60 54 80 54Q100 54 102 88z" className={styles.accent} />
    </>
  ),
  hills: (
    <>
      <path d="M0 88L44 36L72 70L98 44L160 88z" className={styles.main} />
      <circle cx="124" cy="26" r="9" className={styles.accent} />
    </>
  ),
  river: (
    <>
      <path d="M0 56Q40 36 80 56T160 56V70Q120 90 80 70T0 70z" className={styles.accent} />
      <path d="M0 78Q40 58 80 78T160 78V92H0z" className={styles.main} />
    </>
  ),
  building: (
    <>
      <path d="M40 44L80 24L120 44z" className={styles.main} />
      <rect x="46" y="48" width="68" height="40" className={styles.main} />
      <rect x="74" y="62" width="12" height="26" className={styles.accent} />
    </>
  ),
  train: (
    <>
      <rect x="34" y="40" width="92" height="38" rx="8" className={styles.main} />
      <rect x="44" y="48" width="18" height="14" className={styles.bg} />
      <rect x="70" y="48" width="18" height="14" className={styles.bg} />
      <rect x="96" y="48" width="18" height="14" className={styles.accent} />
      <rect x="20" y="84" width="120" height="4" className={styles.main} />
    </>
  ),
  wheel: (
    <>
      <circle cx="56" cy="64" r="20" className={styles.ring} />
      <circle cx="108" cy="64" r="20" className={styles.ring} />
      <path d="M56 64L80 40L108 64M80 40h14" className={styles.stroke} />
    </>
  ),
};

export interface PlaceIllustrationProps {
  kind: string;
  /** Short text for screen readers. Without it the picture is decorative. */
  label?: string;
  className?: string;
}

/**
 * Illustration of a place without a free photo ("ilustrace místa"): a simple
 * drawing in theme colours, never somebody else's picture.
 */
export function PlaceIllustration({ kind, label, className }: PlaceIllustrationProps) {
  const motif = MOTIF[kind as IllustrationKind] ?? 'hills';
  return (
    <svg
      className={cx(styles.svg, className)}
      viewBox="0 0 160 100"
      preserveAspectRatio="xMidYMid slice"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-testid="place-illustration"
      data-kind={kind}
    >
      <rect width="160" height="100" className={styles.bg} />
      <rect y="86" width="160" height="14" className={styles.ground} />
      {SHAPES[motif]}
    </svg>
  );
}

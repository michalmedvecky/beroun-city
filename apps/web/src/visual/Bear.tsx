/**
 * Medvěd: the bear from the town's coat of arms, in a scarf the colour of the
 * river. He shows up sparingly: next to the assistant, in empty states and when
 * something worked out.
 */
export type BearPose = 'wave' | 'think' | 'party' | 'sleep';

/* Colours of the drawing itself, not theme tokens: the bear looks the same in both themes. */
const FUR = '#9b6a44';
const FUR_DARK = '#7a4f31';
const SNOUT = '#ecd2b0';
const EYE = '#2b1a10';
const SCARF = '#35c2b0';
const SCARF_DARK = '#2aa596';
const CHEEK = '#e8833a';

const CONFETTI: readonly (readonly [number, number, string])[] = [
  [18, 30, '#e8833a'],
  [102, 28, '#35c2b0'],
  [14, 58, '#e2b13c'],
  [108, 62, '#e8833a'],
  [60, 6, '#e2b13c'],
  [30, 14, '#35c2b0'],
  [92, 12, '#e8833a'],
];

export function Bear({
  pose = 'wave',
  size = 64,
  label,
  className,
}: {
  pose?: BearPose;
  size?: number;
  /** Accessible name; without it the bear is decorative. */
  label?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 120 124"
      width={size}
      height={size}
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      data-pose={pose}
    >
      <ellipse cx="60" cy="100" rx="30" ry="22" fill={FUR} />
      {pose === 'wave' ? (
        <>
          <path
            d="M84 92C96 80 100 66 96 56"
            stroke={FUR}
            strokeWidth="12"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="96" cy="54" r="7" fill={FUR_DARK} />
        </>
      ) : null}
      {pose === 'party' ? (
        <>
          <path
            d="M36 92C24 80 20 66 24 54M84 92C96 80 100 66 96 54"
            stroke={FUR}
            strokeWidth="12"
            strokeLinecap="round"
            fill="none"
          />
          {CONFETTI.map(([x, y, c], i) => (
            <rect
              key={i}
              x={x}
              y={y}
              width="6"
              height="3"
              rx="1.5"
              fill={c}
              transform={`rotate(${i * 40} ${x} ${y})`}
            />
          ))}
        </>
      ) : null}
      {pose === 'think' ? (
        <>
          <circle cx="100" cy="24" r="12" fill="#fff" stroke={EYE} strokeWidth="2" />
          <circle cx="86" cy="42" r="3" fill="#fff" stroke={EYE} strokeWidth="1.5" />
          <path
            d="M96.5 20.5a3.5 3.5 0 1 1 4.8 3.3c-.9.4-1.3 1.1-1.3 2v.7M100 30.5h.01"
            stroke={EYE}
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : null}
      <path d="M34 80C46 88 74 88 86 80L86 88C74 96 46 96 34 88Z" fill={SCARF} />
      <path d="M70 88l6 18 8-3-4-17z" fill={SCARF_DARK} />
      <circle cx="34" cy="30" r="11" fill={FUR} />
      <circle cx="86" cy="30" r="11" fill={FUR} />
      <circle cx="34" cy="30" r="6" fill={SNOUT} />
      <circle cx="86" cy="30" r="6" fill={SNOUT} />
      <circle cx="60" cy="54" r="30" fill={FUR} />
      <path d="M34 62a30 30 0 0 0 52 0a34 30 0 0 1-52 0z" fill={FUR_DARK} opacity="0.35" />
      <ellipse cx="60" cy="64" rx="14" ry="11" fill={SNOUT} />
      <ellipse cx="60" cy="59" rx="5.5" ry="4" fill={EYE} />
      {pose === 'party' ? (
        <path d="M53 67q7 8 14 0" fill="#7a2e1a" stroke={EYE} strokeWidth="1.5" />
      ) : (
        <path d="M55 67q5 4 10 0" stroke={EYE} strokeWidth="2" fill="none" strokeLinecap="round" />
      )}
      <circle cx="40" cy="62" r="5" fill={CHEEK} opacity="0.35" />
      <circle cx="80" cy="62" r="5" fill={CHEEK} opacity="0.35" />
      {pose === 'sleep' ? (
        <path
          d="M44 52q5 4 10 0M66 52q5 4 10 0M94 22h8l-8 8h8M106 10h6l-6 6h6"
          stroke={EYE}
          strokeWidth="2.4"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <>
          <circle cx="49" cy="51" r="4" fill={EYE} />
          <circle cx="71" cy="51" r="4" fill={EYE} />
          <circle cx="50.5" cy="49.5" r="1.3" fill="#fff" />
          <circle cx="72.5" cy="49.5" r="1.3" fill="#fff" />
        </>
      )}
    </svg>
  );
}

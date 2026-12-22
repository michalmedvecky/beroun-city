import type { SVGProps } from 'react';
import styles from './Icon.module.css';
import { cx } from './cx';

/**
 * Line icons drawn for the demo on a 24 × 24 grid, stroke 2, round ends.
 * They take the colour of the text around them (currentColor).
 */
const PATHS = {
  home: 'M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z',
  chat: 'M20.5 12a8.5 8.5 0 0 1-12.3 7.6L3.5 20.5l1-4.4A8.5 8.5 0 1 1 20.5 12z',
  news: 'M4 4.5h12a1 1 0 0 1 1 1V19a1.5 1.5 0 0 0 3 0V9h-3M4 4.5V19a1.5 1.5 0 0 0 1.5 1.5H18.5M7.5 8.5h6M7.5 12h6M7.5 15.5h4',
  people:
    'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16.5 4.3a3.5 3.5 0 0 1 0 6.4M18.5 14.2a6.5 6.5 0 0 1 3 5.8',
  bear: 'M12 20.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM6.6 8.6a2.5 2.5 0 1 1 3-3M17.4 8.6a2.5 2.5 0 1 0-3-3M10.5 16.5 12 17.5l1.5-1M9.5 12.5h.01M14.5 12.5h.01',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20.5 20.5 16 16',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5V12l3 2',
  lock: 'M6.5 11h11a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 15v2',
  folder: 'M3.5 6.5a1 1 0 0 1 1-1h5l2 2.5h8a1 1 0 0 1 1 1V18.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z',
  doc: 'M14 3H6.5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V7.5zM14 3v4.5h4.5M9 13h6M9 16.5h4',
  megaphone: 'M3.5 10v4l11 5.5v-15zM14.5 9a3 3 0 0 1 0 6M6.5 15.2l1.2 5.3h3l-1.1-4',
  question:
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.6 2.6 0 1 1 3.6 2.4c-.7.3-1.1.9-1.1 1.6v.5M12 17h.01',
  mountain: 'M2.5 20 9 8.5l4 7L15.5 11l6 9zM7.2 11.7 9 13l1.6-1.6',
  wave: 'M3 8c3-2.5 6 2.5 9 0s6 2.5 9 0M3 13c3-2.5 6 2.5 9 0s6 2.5 9 0M3 18c3-2.5 6 2.5 9 0s6 2.5 9 0',
  pin: 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  calendar:
    'M4.5 5.5h15a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1zM3.5 10h17M8 3v4.5M16 3v4.5M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01',
  card: 'M4 5h16a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 4 5zM8.5 12.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.5 16a3 3 0 0 1 6 0M14 9.5h4.5M14 13h3',
  landmark: 'M3 9.5 12 4l9 5.5zM4.5 20.5h15M5.5 12v6M10 12v6M14 12v6M18.5 12v6M3 20.5h18',
  flask:
    'M9.5 3h5M10.5 3v6L4.8 18.5A1.6 1.6 0 0 0 6.2 21h11.6a1.6 1.6 0 0 0 1.4-2.5L13.5 9V3M7.5 14.5h9',
  ball: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5l4 2.9-1.5 4.7h-5L8 10.4zM12 3v4.5M16 10.4l4.6-1.4M14.5 15.1l2.8 3.9M9.5 15.1l-2.8 3.9M8 10.4 3.4 9',
  medal: 'M8 3h8l-2 6h-4zM12 21a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11zM12 13v2.5l1.5 1',
  sun: 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  alert:
    'M10.3 4.2 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0zM12 9.5v4M12 17h.01',
  barrier:
    'M3.5 8.5h17v5h-17zM7 8.5l5 5M12 8.5l5 5M6 13.5v7M18 13.5v7M6 8.5V5.5M18 8.5V5.5M4 20.5h4M16 20.5h4',
  wallet:
    'M4.5 6.5h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-14a1 1 0 0 1-1-1V5a1.5 1.5 0 0 1 1.5-1.5H16v3M15 13.5h4.5M15.5 13.5h.01',
  hello: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14a4 4 0 0 0 7 0M9 9.5h.01M15 9.5h.01',
  ballot: 'M3.5 12.5h17v8h-17zM7 12.5V4.5h10v8M9.5 8.5l2 2 3.5-3.5M7.5 16.5h9',
  shield: 'M12 21s8-3.5 8-10V5.5L12 3 4 5.5V11c0 6.5 8 10 8 10zM9 12l2 2 4-4',
  houses:
    'M2.5 11 8 6.5l5.5 4.5V20.5h-11zM6 20.5v-4h4v4M13.5 9.5 17 6.5l4.5 3.7v10.3h-8M17.5 13.5h.01M17.5 17h.01',
  key: 'M8 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM11.5 10.5 20.5 10.5M17.5 10.5v3M20.5 10.5v3.5M7 12h.01',
  xray: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M12 7v10M8.5 9.5c1.5.8 5.5.8 7 0M8.5 12.5c1.5.8 5.5.8 7 0M9 15.5c1.4.6 4.6.6 6 0',
  compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z',
  screen:
    'M3.5 4.5h17a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-17a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM8 21h8M12 17.5V21',
  image:
    'M4.5 4h15A1.5 1.5 0 0 1 21 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5v-13A1.5 1.5 0 0 1 4.5 4zM3 16l5-5 4 4 3-3 6 6M15.5 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  text: 'M4 5h16M4 9.5h16M4 14h16M4 18.5h10',
  user: 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM3.5 21a8.5 8.5 0 0 1 17 0',
  edit: 'M14 4.5 19.5 10M4 20l1.2-5.2L15.5 4.5a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3L9.2 18.8z',
  trip: 'M8 3.5c2 0 3 1.5 3 3.5v4.5H5V7c0-2 1-3.5 3-3.5zM5 11.5l-.5 5.5h7l-.5-5.5M14.5 20.5l3-9 3 9M16 16h3',
  music:
    'M9 18V5.5l11-2V16M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM9 9.5l11-2',
  film: 'M4 4.5h16a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM7.5 4.5v15M16.5 4.5v15M3 9h4.5M3 15h4.5M16.5 9H21M16.5 15H21',
  masks:
    'M3.5 4.5c3 1.2 6.5 1.2 9.5 0v6a4.75 4.75 0 0 1-9.5 0zM6.5 8.5h.01M10 8.5h.01M6.5 12a2.5 2.5 0 0 0 3.5 0M15 9.5c2.2.6 4 .5 5.5-.2v5.5a4.75 4.75 0 0 1-8 3.4M16.5 13h.01M19 13h.01M16.5 16.5a2.5 2.5 0 0 1 2.5 0',
  book: 'M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5zM4 20.5V5.5M20 20.5V5.5',
  leaf: 'M5 19c0-8 5-14 15-14 0 10-6 15-13 14M5 19c3-4 6-7 10-9',
  recycle:
    'M7.5 9 5 13.5a2 2 0 0 0 1.7 3H10M8.5 5.5 10.3 2.5a2 2 0 0 1 3.4 0L16 6.5M14 16.5h3.3a2 2 0 0 0 1.7-3l-1.5-2.5M6 7l2.5-1.5L10 8M16 10l1.5 1.5-.5 3M12 19l-2-2.5 2-2.5',
  basket:
    'M3 10h18l-2 9.5a1 1 0 0 1-1 .8H6a1 1 0 0 1-1-.8zM7.5 10 11 4M16.5 10 13 4M9 14v3M12 14v3M15 14v3',
  bike: 'M5.5 18a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM18.5 18a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5.5 14.5 9 8h6l3.5 6.5M9 8l3 6.5h-6.5M15 8l-1-3h-2.5',
  cup: 'M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 9.5h1.5a2.5 2.5 0 0 1 0 5H17M8 2.5v3M12 2.5v3',
  vase: 'M9 3h6M10 3v3c-3 1.5-4.5 4-4.5 7.5A7 7 0 0 0 9 20h6a7 7 0 0 0 3.5-6.5C18.5 10 17 7.5 14 6V3M7 12h10',
  flame:
    'M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-2 2-3 4-3 6-1-1-1.5-2-1.5-3C7.5 10 6 12.5 6 15a6 6 0 0 0 6 6z',
  heart: 'M12 20.5s-8-4.6-8-10.5a4.5 4.5 0 0 1 8-2.8 4.5 4.5 0 0 1 8 2.8c0 5.9-8 10.5-8 10.5z',
} as const;

export type IconName = keyof typeof PATHS;

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName;
  /** Size in pixels. Default: 1.25em, so the icon follows the text. */
  size?: number;
}

/** A line icon. Decorative: the text next to it or the button label names it. */
export function Icon({ name, size, className, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={cx(styles.icon, className)}
      aria-hidden="true"
      focusable="false"
      data-icon={name}
      {...rest}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/**
 * Emoji that features, roles and buttons have always used, mapped to icons.
 * A feature keeps its emoji in the registry (it is also the fallback); the UI
 * shows the drawn icon where one exists.
 */
const EMOJI: Readonly<Record<string, IconName>> = {
  '🏠': 'home',
  '💬': 'chat',
  '📰': 'news',
  '🤝': 'people',
  '🐻': 'bear',
  '🔎': 'search',
  '🔍': 'search',
  '📝': 'edit',
  '📄': 'text',
  '📣': 'megaphone',
  '🥾': 'trip',
  '🌊': 'wave',
  '📍': 'pin',
  '📅': 'calendar',
  '🪪': 'card',
  '🏛️': 'landmark',
  '🏛': 'landmark',
  '🧪': 'flask',
  '⚽': 'ball',
  '🏅': 'medal',
  '☀️': 'sun',
  '☀': 'sun',
  '🚨': 'alert',
  '🚧': 'barrier',
  '👛': 'wallet',
  '👋': 'hello',
  '🗳️': 'ballot',
  '🗳': 'ballot',
  '🛡️': 'shield',
  '🛡': 'shield',
  '🏘️': 'houses',
  '🏘': 'houses',
  '🔑': 'key',
  '❓': 'question',
  '🔒': 'lock',
  '⏱️': 'clock',
  '⏱': 'clock',
  '🗂️': 'folder',
  '🗂': 'folder',
  '👥': 'people',
  '🩻': 'xray',
  '🧭': 'compass',
  '📺': 'screen',
  '🖼️': 'image',
  '🖼': 'image',
  '🙂': 'user',
  '❤️': 'heart',
  '🎵': 'music',
  '🎶': 'music',
  '🎬': 'film',
  '🎭': 'masks',
  '📚': 'book',
  '📖': 'book',
  '🌱': 'leaf',
  '♻️': 'recycle',
  '♻': 'recycle',
  '🧺': 'basket',
  '🚴': 'bike',
  '☕': 'cup',
  '🏺': 'vase',
  '🚒': 'flame',
  '🧠': 'question',
  '🧸': 'heart',
};

/** The drawn icon for an emoji, if there is one. */
export function iconForEmoji(symbol: string): IconName | undefined {
  return EMOJI[symbol] ?? EMOJI[symbol.replace(/\uFE0F/g, '')];
}

/** Shows the drawn icon for an emoji, or the emoji itself when none is drawn. */
export function Glyph({ symbol, size }: { symbol: string; size?: number }) {
  const name = iconForEmoji(symbol);
  return name ? <Icon name={name} size={size} /> : <>{symbol}</>;
}

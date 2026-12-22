export const THEMES = ['classic', 'visual'] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_LABELS: Record<Theme, string> = {
  classic: 'Klasický',
  visual: 'Obrázkový',
};

/**
 * Colours that cannot be CSS variables: the web app manifest and the
 * `theme-color` meta tag. Keep them in sync with tokens.css.
 */
export const THEME_META: Record<Theme, { background: string; themeColor: string }> = {
  classic: { background: '#fbf6ec', themeColor: '#26332f' },
  visual: { background: '#231b36', themeColor: '#231b36' },
};

export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value);
}

/** Switches the whole client to a theme with one attribute. */
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  root.dataset.theme = theme;
  const meta = root.ownerDocument.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', THEME_META[theme].themeColor);
}

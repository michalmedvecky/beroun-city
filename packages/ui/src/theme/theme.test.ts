/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { THEMES, THEME_META, applyTheme } from './theme';

const tokens = readFileSync(resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');

describe('themes', () => {
  it('switches with one attribute', () => {
    applyTheme('visual');
    expect(document.documentElement.dataset.theme).toBe('visual');
    applyTheme('classic');
    expect(document.documentElement.dataset.theme).toBe('classic');
  });

  it('has a token block for every theme', () => {
    for (const theme of THEMES) {
      expect(tokens).toContain(`[data-theme='${theme}']`);
    }
  });

  it('keeps manifest colours in sync with tokens.css', () => {
    expect(tokens).toContain(`--color-bg: ${THEME_META.classic.background}`);
    expect(tokens).toContain(`--color-bg: ${THEME_META.visual.background}`);
  });
});

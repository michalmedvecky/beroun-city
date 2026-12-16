import { validateXRay } from '@beroun/ui';
import { describe, expect, it } from 'vitest';
import { FEATURES, NAV_SLOTS, navFeatures } from './registry';

describe('feature registry', () => {
  it('has unique ids and paths', () => {
    const ids = FEATURES.map((feature) => feature.id);
    const paths = FEATURES.map((feature) => feature.path);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('gives every feature a complete x-ray', () => {
    for (const feature of FEATURES) {
      expect(validateXRay(feature.xray), feature.id).toEqual([]);
    }
  });

  it('uses simple relative paths under /app', () => {
    for (const feature of FEATURES) {
      expect(feature.path).toMatch(/^[a-z0-9-]+$/);
    }
  });

  it('puts at most four features into the bottom bar', () => {
    expect(navFeatures().length).toBeLessThanOrEqual(NAV_SLOTS);
  });
});

import type { XRayDescription } from '@beroun/ui';
import type { ComponentType, LazyExoticComponent } from 'react';
import type { Audience } from '../demo/audience';

/** One entry in the feature registry. See registry.ts. */
export interface FeatureDefinition {
  /** Stable id, English, e.g. `posts`. */
  id: string;
  /** Name in navigation, Czech, short. */
  title: string;
  /** Emoji or short symbol shown in navigation. */
  icon: string;
  /** Path under /app, Czech, e.g. `deni` gives /app/deni. */
  path: string;
  /** Who may use it. */
  audience: Audience;
  /** Show in the bottom bar. Only the first four fit; everything is in the app home. */
  nav?: boolean;
  /** The screen, loaded lazily. */
  screen: LazyExoticComponent<ComponentType>;
  /** X-ray description. Required: a feature without it is not done. */
  xray: XRayDescription;
}

import { lazy } from 'react';
import { exampleXRay } from './example/xray';
import { identityXRay } from './identity/xray';
import type { FeatureDefinition } from './types';
import { clubsXRay } from './clubs/xray';
import { calendarXRay } from './calendar/xray';
import { badgesXRay } from './badges/xray';

/**
 * The feature registry: the only place that lists features.
 *
 * A new feature is one entry below (name, icon, path, who may use it), plus the
 * import of its x-ray description. Navigation and the app home build themselves
 * from this list. Code of the feature lives in `features/<name>/`.
 */
export const FEATURES: readonly FeatureDefinition[] = [
  {
    id: 'identity',
    title: 'Já a ověření',
    icon: '🪪',
    path: 'identita',
    audience: 'everyone',
    screen: lazy(() => import('./identity/IdentityScreen')),
    xray: identityXRay,
  },
  {
    id: 'example',
    title: 'Ukázka',
    icon: '🧪',
    path: 'ukazka',
    audience: 'everyone',
    nav: true,
    screen: lazy(() => import('./example/ExampleScreen')),
    xray: exampleXRay,
  },
  {
    id: 'clubs',
    title: 'Spolky',
    icon: '⚽',
    path: 'spolky',
    audience: 'everyone',
    screen: lazy(() => import('./clubs/ClubsScreen')),
    xray: clubsXRay,
  },
  {
    id: 'calendar',
    title: 'Kalendář',
    icon: '📅',
    path: 'kalendar',
    audience: 'everyone',
    screen: lazy(() => import('./calendar/CalendarScreen')),
    xray: calendarXRay,
  },
  {
    id: 'badges',
    title: 'Odznaky a výzvy',
    icon: '🏅',
    path: 'odznaky',
    audience: 'everyone',
    screen: lazy(() => import('./badges/BadgesScreen')),
    xray: badgesXRay,
  },
];

/** How many features fit into the bottom bar next to Home. */
export const NAV_SLOTS = 4;

export function navFeatures(features: readonly FeatureDefinition[] = FEATURES) {
  return features.filter((feature) => feature.nav).slice(0, NAV_SLOTS);
}

export function featureByPath(path: string, features: readonly FeatureDefinition[] = FEATURES) {
  return features.find((feature) => feature.path === path);
}

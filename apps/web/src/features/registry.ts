import { lazy } from 'react';
import { exampleXRay } from './example/xray';
import { identityXRay } from './identity/xray';
import { defectsXRay } from './defects/xray';
import { alertsXRay, todayXRay, welcomeXRay } from './today/xray';
import { walletXRay } from './wallet/xray';
import type { FeatureDefinition } from './types';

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
    id: 'today',
    title: 'Dnes v Berouně',
    icon: '☀️',
    path: 'dnes',
    audience: 'everyone',
    screen: lazy(() => import('./today/TodayScreen')),
    xray: todayXRay,
  },
  {
    id: 'alerts',
    title: 'Upozornění',
    icon: '🚨',
    path: 'upozorneni',
    audience: 'everyone',
    screen: lazy(() => import('./today/AlertsScreen')),
    xray: alertsXRay,
  },
  {
    id: 'defects',
    title: 'Závady',
    icon: '🚧',
    path: 'zavady',
    audience: 'everyone',
    screen: lazy(() => import('./defects/DefectsScreen')),
    xray: defectsXRay,
  },
  {
    id: 'wallet',
    title: 'Peněženka',
    icon: '👛',
    path: 'penezenka',
    audience: { tiers: ['visitor', 'resident', 'citizen'] },
    screen: lazy(() => import('./wallet/WalletScreen')),
    xray: walletXRay,
  },
  {
    id: 'welcome',
    title: 'Vítej v Berouně',
    icon: '👋',
    path: 'vitej',
    audience: 'everyone',
    screen: lazy(() => import('./today/WelcomeScreen')),
    xray: welcomeXRay,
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

import { lazy } from 'react';
import { exampleXRay } from './example/xray';
import { feedXRay } from './feed/xray';
import { identityXRay } from './identity/xray';
import { votingXRay } from './voting/xray';
import { marketXRay } from './market/xray';
import { messagesXRay } from './messages/xray';
import { officeXRay } from './office/xray';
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
    id: 'messages',
    title: 'Zprávy',
    icon: '💬',
    path: 'zpravy',
    audience: 'everyone',
    screen: lazy(() => import('./messages/MessagesScreen')),
    xray: messagesXRay,
  },
  {
    id: 'office',
    title: 'Úřad',
    icon: '🏛️',
    path: 'urad',
    audience: 'everyone',
    screen: lazy(() => import('./office/OfficeScreen')),
    xray: officeXRay,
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
    id: 'voting',
    title: 'Rozhodování',
    icon: '🗳️',
    path: 'rozhodovani',
    audience: 'everyone',
    screen: lazy(() => import('./voting/VotingScreen')),
    xray: votingXRay,
  },
  {
    id: 'feed',
    title: 'Dění',
    icon: '📰',
    path: 'deni',
    audience: 'everyone',
    nav: true,
    screen: lazy(() => import('./feed/FeedScreen')),
    xray: feedXRay,
  },
  {
    id: 'market',
    title: 'Sousedé',
    icon: '🤝',
    path: 'sousede',
    audience: 'everyone',
    screen: lazy(() => import('./market/MarketScreen')),
    xray: marketXRay,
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

import { lazy } from 'react';
import { exampleXRay } from './example/xray';
import { feedXRay } from './feed/xray';
import { identityXRay } from './identity/xray';
import { defectsXRay } from './defects/xray';
import { alertsXRay, todayXRay, welcomeXRay } from './today/xray';
import { walletXRay } from './wallet/xray';
import { votingXRay } from './voting/xray';
import { marketXRay } from './market/xray';
import { messagesXRay } from './messages/xray';
import { officeXRay } from './office/xray';
import type { FeatureDefinition } from './types';
import { clubsXRay } from './clubs/xray';
import { calendarXRay } from './calendar/xray';
import { badgesXRay } from './badges/xray';
import { assistantXRay } from './assistant/xray';
import { moderatorXRay } from './moderator/xray';
import { federationXRay, trustXRay, xrayOverviewXRay } from './presentation/xray';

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
    nav: true,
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
    nav: true,
    screen: lazy(() => import('./market/MarketScreen')),
    xray: marketXRay,
  },
  {
    id: 'assistant',
    title: 'Medvěd',
    icon: '🐻',
    path: 'medved',
    audience: 'everyone',
    nav: true,
    screen: lazy(() => import('./assistant/AssistantScreen')),
    xray: assistantXRay,
  },
  {
    id: 'moderator',
    title: 'Moderace',
    icon: '🛡️',
    path: 'moderace',
    audience: 'everyone',
    screen: lazy(() => import('./moderator/ModerationScreen')),
    xray: moderatorXRay,
  },
  {
    id: 'federation',
    title: 'Dvě města',
    icon: '🏘️',
    path: 'federace',
    audience: 'everyone',
    screen: lazy(() => import('./presentation/FederationScreen')),
    xray: federationXRay,
  },
  {
    id: 'trust',
    title: 'Kdo to drží',
    icon: '🔑',
    path: 'kdo-to-drzi',
    audience: 'everyone',
    screen: lazy(() => import('./presentation/TrustScreen')),
    xray: trustXRay,
  },
  {
    id: 'xray-overview',
    title: 'Jak to funguje',
    icon: '🩻',
    path: 'rentgen',
    audience: 'everyone',
    screen: lazy(() => import('./presentation/XRayOverviewScreen')),
    xray: xrayOverviewXRay,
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

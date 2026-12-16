import { BottomNav, Header, XRayButton, type NavLinkProps } from '@beroun/ui';
import { Link, Route, Routes, useLocation } from 'react-router';
import { Logo } from '../../shell/Logo';
import { ThemeToggle } from '../../shell/ThemeToggle';
import { Home, MapPage, PlaceDetail, PlacesPage, SavedPage, TripDetail } from './pages';
import { LangSwitch } from './parts';
import { useT } from './i18n';
import { useGuideState } from './saved';
import styles from './Guide.module.css';

function RouterLink({ to, ...rest }: NavLinkProps) {
  return <Link to={to} {...rest} />;
}

/** `/pruvodce`: the whole guide. Content is bundled, so saved trips work without a signal. */
export default function GuideApp() {
  const { t } = useT();
  const { pathname } = useLocation();
  const saved = useGuideState();
  const count = saved.places.length + saved.trips.length;
  const is = (path: string) => pathname === path || pathname.startsWith(`${path}/`);
  const items = [
    {
      id: 'home',
      label: t('home'),
      icon: '🧭',
      href: '/pruvodce',
      active: pathname === '/pruvodce' || pathname === '/pruvodce/',
    },
    {
      id: 'map',
      label: t('map'),
      icon: '🗺️',
      href: '/pruvodce/mapa',
      active: is('/pruvodce/mapa'),
    },
    {
      id: 'places',
      label: t('allPlaces'),
      icon: '📍',
      href: '/pruvodce/mista',
      active: is('/pruvodce/mista'),
    },
    {
      id: 'saved',
      label: count ? `${t('saved')} (${count})` : t('saved'),
      icon: '★',
      href: '/pruvodce/ulozene',
      active: is('/pruvodce/ulozene'),
    },
  ];
  return (
    <div className={styles.shell}>
      <Header
        title={<Logo name={t('title')} to="/pruvodce" compact />}
        actions={
          <>
            <LangSwitch />
            <ThemeToggle />
            <XRayButton />
          </>
        }
      />
      <main className={styles.main}>
        <Routes>
          <Route index element={<Home />} />
          <Route path="mapa" element={<MapPage />} />
          <Route path="mista" element={<PlacesPage />} />
          <Route path="misto/:id" element={<PlaceDetail />} />
          <Route path="vylet/:id" element={<TripDetail />} />
          <Route path="ulozene" element={<SavedPage />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <BottomNav items={items} linkComponent={RouterLink} label={t('navLabel')} />
    </div>
  );
}

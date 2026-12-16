import { BottomNav, Header, XRayButton, type NavLinkProps } from '@beroun/ui';
import { Link, Route, Routes, useLocation } from 'react-router';
import { FEATURES, navFeatures } from '../../features/registry';
import { AlertBanner } from '../../features/today/alerts';
import { InstanceSwitcher } from '../../shell/InstanceSwitcher';
import { Logo } from '../../shell/Logo';
import { RoleSwitcher } from '../../shell/RoleSwitcher';
import { SurfaceLayout } from '../../shell/SurfaceLayout';
import { ThemeToggle } from '../../shell/ThemeToggle';
import { appSurfaceXRay } from '../../xray/surfaces';
import { AppHome } from './AppHome';
import styles from './AppSurface.module.css';
import { FeatureRoute, NotFound } from './FeatureRoute';

function RouterLink({ to, ...rest }: NavLinkProps) {
  return <Link to={to} {...rest} />;
}

/** `/app`: the mobile app. Features come from the registry. */
export default function AppSurface() {
  const { pathname } = useLocation();
  const navItems = [
    { id: 'home', label: 'Domů', icon: '🏠', href: '/app', active: pathname === '/app' },
    ...navFeatures().map((feature) => {
      const href = `/app/${feature.path}`;
      return {
        id: feature.id,
        label: feature.title,
        icon: feature.icon,
        href,
        active: pathname === href || pathname.startsWith(`${href}/`),
      };
    }),
  ];

  return (
    <SurfaceLayout xray={appSurfaceXRay}>
      <div className={styles.app}>
        <AlertBanner />
        <Header
          title={<Logo name="Brána" to="/app" compact />}
          actions={
            <>
              <InstanceSwitcher />
              <RoleSwitcher />
              <ThemeToggle />
              <XRayButton />
            </>
          }
        />
        <main className={styles.main}>
          <Routes>
            <Route index element={<AppHome />} />
            {FEATURES.map((feature) => (
              <Route
                key={feature.id}
                path={`${feature.path}/*`}
                element={<FeatureRoute feature={feature} />}
              />
            ))}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <BottomNav items={navItems} linkComponent={RouterLink} />
      </div>
    </SurfaceLayout>
  );
}

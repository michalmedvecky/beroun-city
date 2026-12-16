import { Link, useLocation } from 'react-router';
import { SURFACES, type SurfaceId } from '../demo/surfaces';
import styles from './SurfaceNav.module.css';

export function surfaceForPath(pathname: string): SurfaceId {
  if (pathname === '/app' || pathname.startsWith('/app/')) return 'app';
  if (pathname.startsWith('/pruvodce')) return 'guide';
  if (pathname.startsWith('/displej')) return 'display';
  return 'web';
}

/** Switches between the four surfaces. Lives in the demo banner on every surface. */
export function SurfaceNav() {
  const { pathname } = useLocation();
  const active = surfaceForPath(pathname);
  return (
    <nav className={styles.nav} aria-label="Plochy dema">
      {SURFACES.map((surface) => (
        <Link
          key={surface.id}
          to={surface.path}
          className={styles.link}
          aria-current={surface.id === active ? 'page' : undefined}
          aria-label={surface.label}
        >
          {surface.short}
        </Link>
      ))}
    </nav>
  );
}

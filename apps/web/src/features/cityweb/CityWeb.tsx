import { Logo } from '../../shell/Logo';
import { ThemeToggle } from '../../shell/ThemeToggle';
import { XRayButton } from '@beroun/ui';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router';
import { AlertBanner } from '../today/alerts';
import { CityDataProvider, useCityData } from './data';
import { safeUrl } from './model';
import {
  Board,
  ContentDetail,
  Directory,
  EventDetail,
  Events,
  Home,
  Mandatory,
  News,
  Numbers,
  Organizations,
  SearchPage,
  Situations,
} from './pages';
import { SearchBox } from './parts';
import styles from './cityweb.module.css';

const NAV = [
  ['/situace', 'Vyřídit'],
  ['/aktuality', 'Aktuality'],
  ['/akce', 'Akce'],
  ['/urad', 'Úřad'],
  ['/deska', 'Úřední deska'],
  ['/cisla', 'V číslech'],
  ['/organizace', 'Organizace'],
] as const;

function TopBar() {
  const { pathname } = useLocation();
  return (
    <div className={styles.top}>
      <div className={`${styles.wrap} ${styles.topInner}`}>
        <Logo name="Beroun" to="/" />
        <nav className={styles.nav} aria-label="Web města">
          {NAV.map(([to, label]) => (
            <NavLink key={to} to={to}>
              {label}
            </NavLink>
          ))}
          <a href="/pruvodce">Pro turisty</a>
        </nav>
        <div className={styles.topActions}>
          <ThemeToggle />
          <XRayButton />
        </div>
      </div>
      {pathname !== '/' && pathname !== '/hledat' ? (
        <div className={`${styles.wrap}`} style={{ paddingBottom: 'var(--space-3)' }}>
          <SearchBox />
        </div>
      ) : null}
    </div>
  );
}

function Footer() {
  const { byKind } = useCityData();
  const pages = byKind('page').slice(0, 8);
  return (
    <footer className={styles.footer}>
      <div className={`${styles.wrap} ${styles.footerGrid}`}>
        <section aria-labelledby="mandatory">
          <h2 id="mandatory">Povinně zveřejňované informace</h2>
          {pages.length ? (
            <ul className={styles.footerLinks}>
              {pages.map((p) => (
                <li key={p.hash}>
                  <a href={safeUrl(p.url)} target="_blank" rel="noreferrer noopener">
                    {p.title}
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.meta}>Odkazy se načtou z webu města.</p>
          )}
          <p>
            <Link className={styles.more} to="/povinne">
              Všechny odkazy
            </Link>
          </p>
        </section>
        <section aria-labelledby="about">
          <h2 id="about">O tomhle webu</h2>
          <p className={styles.disclaimer} data-testid="demo-disclaimer">
            Neoficiální demo. Není to web města. Obsah je převzatý ke dni převzetí a u každé stránky
            je odkaz na originál.
          </p>
          <p className={styles.credit}>
            Smlouvy a zakázky: Hlídač státu (CC BY 4.0). Mapové podklady: © přispěvatelé
            OpenStreetMap.
          </p>
        </section>
      </div>
    </footer>
  );
}

/** The city web: `/` and its pages. Reads imported content and live records, keeps no copy. */
export function CityWeb() {
  return (
    <CityDataProvider>
      <div className={styles.site} data-surface="web">
        <TopBar />
        <AlertBanner />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/hledat" element={<SearchPage />} />
          <Route path="/situace" element={<Situations />} />
          <Route path="/p/:hash" element={<ContentDetail />} />
          <Route path="/urad" element={<Directory />} />
          <Route path="/aktuality" element={<News />} />
          <Route path="/akce" element={<Events />} />
          <Route path="/akce/:hash" element={<EventDetail />} />
          <Route path="/deska" element={<Board />} />
          <Route path="/cisla" element={<Numbers />} />
          <Route path="/organizace" element={<Organizations />} />
          <Route path="/povinne" element={<Mandatory />} />
          <Route path="*" element={<Home />} />
        </Routes>
        <Footer />
      </div>
    </CityDataProvider>
  );
}

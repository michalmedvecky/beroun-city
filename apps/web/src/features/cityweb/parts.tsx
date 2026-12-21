import { Icon } from '@beroun/ui';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { qrMatrix, qrPath } from '../../identity/qr';
import { useCityData } from './data';
import { formatDate, safeUrl, type SourceInfo } from './model';
import { KIND_LABELS, type SearchHit } from './search';
import styles from './cityweb.module.css';

/** Stylised town on a river under the hero: made of theme colours, no photo needed. */
export function Skyline() {
  return (
    <svg
      className={styles.skyline}
      viewBox="0 0 1440 200"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <path
        className={styles.skylineFar}
        d="M0 200V120l120-40 160 50 150-60 170 55 190-70 180 60 170-45 150 40 150-30v120z"
      />
      <path
        className={styles.skylineMid}
        d="M0 200v-60h60v-30l30-20 30 20v30h50v-45h30v-30l25-25 25 25v30h30v45h70v-35h40v-60l20-30 20 30v60h40v35h90v-50h60v-25l30-20 30 20v25h50v50h80v-70l30-35 30 35v70h60v-40h70v-28l25-30 25 30v28h60v40h90v-45h50v-25l40-30 40 30v25h40v45h60v-55h60v55z"
      />
      <path
        className={styles.skylineNear}
        d="M0 200v-30h90v-28l22-24 22 24v28h60v-18h70v18h70v-48l16-34 16 34v48h90v-26h60v26h70v-34h54v34h130v-30h40v-22l24-22 24 22v22h90v30h120v-38h66v38h90v-24h50v24h60v-30h80v30z"
      />
      <path
        className={styles.river}
        d="M0 200v-16c180 8 300-10 480-2s300 10 480 0 340-8 480 2v16z"
      />
      <g className={styles.windows}>
        <rect x="108" y="150" width="8" height="10" />
        <rect x="508" y="132" width="8" height="12" />
        <rect x="868" y="156" width="8" height="10" />
        <rect x="1200" y="144" width="8" height="10" />
      </g>
    </svg>
  );
}

/** "Převzato z …" with the link to the original and the date of the copy. */
export function Provenance({ source, url }: { source: SourceInfo; url: string }) {
  const fictional = /smyšlen/i.test(source.name) || /example\.org/.test(url);
  return (
    <p className={styles.source} data-testid="provenance">
      <span>
        Převzato z: {source.name}
        {source.fetchedAt ? `, ${formatDate(source.fetchedAt)}` : ''}
      </span>
      <a href={safeUrl(url)} target="_blank" rel="noreferrer noopener">
        Otevřít originál
      </a>
      {fictional ? <span className={styles.demoTag}>smyšlená ukázka</span> : null}
    </p>
  );
}

/**
 * A link into the app. On a wide screen the same address also shows as a QR
 * code, so someone in the room can open it on the phone.
 */
export function AppLink({
  to,
  children,
  primary,
}: {
  to: string;
  children: ReactNode;
  primary?: boolean;
}) {
  return (
    <Link to={to} className={`${styles.btn} ${primary ? styles.btnPrimary : ''}`}>
      {children}
    </Link>
  );
}

export function QrPanel({ to, label }: { to: string; label: string }) {
  const { path, viewBox } = useMemo(() => qrPath(qrMatrix(`${window.location.origin}${to}`)), [to]);
  return (
    <div className={styles.qrWide} data-testid="app-qr">
      <svg viewBox={viewBox} role="img" aria-label={label} shapeRendering="crispEdges">
        <path d={path} fill="currentColor" />
      </svg>
      <small>Namiř telefon a otevři to v aplikaci.</small>
    </div>
  );
}

/** Block "do aplikace": what the web does not do itself. */
export function AppBox() {
  return (
    <section className={styles.appBox} aria-labelledby="appbox-title" data-testid="app-box">
      <h2 id="appbox-title">Něco potřebuješ udělat?</h2>
      <p>Web ukazuje. Ptát se, hlásit a hlasovat se dá v aplikaci.</p>
      <div className={styles.appActions}>
        <AppLink to="/app/urad/zeptej-se" primary>
          Zeptat se úřadu
        </AppLink>
        <AppLink to="/app/zavady">Nahlásit závadu</AppLink>
        <AppLink to="/app/rozhodovani">Hlasovat</AppLink>
      </div>
      <QrPanel to="/app" label="QR kód s adresou aplikace" />
    </section>
  );
}

function ResultLink({
  hit,
  active,
  onPick,
}: {
  hit: SearchHit;
  active: boolean;
  onPick: () => void;
}) {
  const internal = hit.doc.to.startsWith('/pruvodce');
  const content = (
    <>
      <span className={styles.resultTitle}>
        <span className={styles.kind}>{KIND_LABELS[hit.doc.kind]}</span>
        {hit.doc.title}
      </span>
      {hit.doc.snippet ? (
        <span className={styles.resultMeta}>{hit.doc.snippet.slice(0, 110)}</span>
      ) : null}
    </>
  );
  return internal ? (
    <a className={styles.result} href={hit.doc.to} role="option" aria-selected={active}>
      {content}
    </a>
  ) : (
    <Link
      className={styles.result}
      to={hit.doc.to}
      role="option"
      aria-selected={active}
      onClick={onPick}
    >
      {content}
    </Link>
  );
}

export function medvedLink(query: string): string {
  return `/app/medved?q=${encodeURIComponent(query)}`;
}

/** Search as you type. Results come from the index in the browser, 60 ms after the last key. */
export function SearchBox({
  initial = '',
  autoFocus = false,
}: {
  initial?: string;
  autoFocus?: boolean;
}) {
  const { index } = useCityData();
  const navigate = useNavigate();
  const id = useId();
  const [text, setText] = useState(initial);
  const [query, setQuery] = useState(initial);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(text), 60);
    return () => window.clearTimeout(timer);
  }, [text]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const hits = useMemo(() => index.search(query, 7), [index, query]);
  const trimmed = query.trim();
  const showPanel = open && trimmed.length > 0;
  const rows = hits.length + 2;

  function go(path: string) {
    setOpen(false);
    void navigate(path);
  }

  return (
    <div className={styles.search} ref={box} role="search">
      <form
        className={styles.searchField}
        onSubmit={(e) => {
          e.preventDefault();
          if (active >= 0 && active < hits.length) go(hits[active]!.doc.to);
          else if (active === hits.length) go(medvedLink(trimmed));
          else if (text.trim()) go(`/hledat?q=${encodeURIComponent(text.trim())}`);
        }}
      >
        <Icon name="search" />
        <input
          type="search"
          role="combobox"
          aria-label="Hledat na webu města"
          aria-expanded={showPanel}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          autoComplete="off"
          enterKeyHint="search"
          placeholder="Co hledáš? Třeba občanka, popelnice, kdy je otevřeno"
          // The place for a screen reader to start: the box is the first thing on the page.
          autoFocus={autoFocus}
          value={text}
          data-testid="search-input"
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => (a + 1) % rows);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => (a <= 0 ? rows - 1 : a - 1));
            } else if (e.key === 'Escape') setOpen(false);
          }}
        />
      </form>
      {showPanel ? (
        <div
          className={styles.panel}
          id={`${id}-list`}
          role="listbox"
          aria-label="Výsledky hledání"
          data-testid="search-panel"
        >
          {hits.length === 0 ? (
            <p className={styles.noResult} role="status">
              Nic jsem nenašel. Zkus jiné slovo, nebo se zeptej Medvěda.
            </p>
          ) : (
            hits.map((hit, i) => (
              <ResultLink
                key={hit.doc.id}
                hit={hit}
                active={i === active}
                onPick={() => setOpen(false)}
              />
            ))
          )}
          <a
            className={`${styles.result} ${styles.medved}`}
            href={medvedLink(trimmed)}
            role="option"
            aria-selected={active === hits.length}
            data-testid="ask-medved"
          >
            <span className={styles.resultTitle}>🐻 Zeptat se Medvěda: „{trimmed}“</span>
            <span className={styles.resultMeta}>Odpoví v aplikaci a řekne, odkud to ví.</span>
          </a>
          <Link
            className={styles.result}
            to={`/hledat?q=${encodeURIComponent(trimmed)}`}
            role="option"
            aria-selected={active === hits.length + 1}
            onClick={() => setOpen(false)}
          >
            <span className={styles.resultTitle}>Všechny výsledky</span>
          </Link>
        </div>
      ) : null}
    </div>
  );
}

import { Icon } from '@beroun/ui';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { qrMatrix, qrPath } from '../../identity/qr';
import { useMood } from '../../visual/mood';
import { Townscape, townscapeFrame, type TownscapeView } from '../../visual/Townscape';
import { useCityData } from './data';
import { formatDate, safeUrl, type SourceInfo } from './model';
import { KIND_LABELS, type SearchHit } from './search';
import styles from './cityweb.module.css';

/**
 * Head of a subpage: title on the sky of the time of day, with a cut-out of
 * the drawing of Husovo náměstí standing on its lower edge.
 */
export function PageHead({
  title,
  lead,
  kicker,
  back,
  motif = 'gate',
}: {
  title: ReactNode;
  lead?: ReactNode;
  kicker?: ReactNode;
  back?: { to: string; label: string };
  motif?: TownscapeView;
}) {
  const mood = useMood();
  return (
    <header className={styles.pageHead} style={townscapeFrame(mood)} data-mood={mood}>
      <div className={`${styles.wrap} ${styles.pageHeadInner}`}>
        <div className={styles.pageHeadText}>
          {back ? (
            <Link className={styles.back} to={back.to}>
              ← {back.label}
            </Link>
          ) : null}
          {kicker ? <p className={styles.kicker}>{kicker}</p> : null}
          <h1>{title}</h1>
          {lead ? <p className={styles.pageLead}>{lead}</p> : null}
        </div>
        <Townscape className={styles.pageHeadArt} mood={mood} view={motif} />
      </div>
    </header>
  );
}

/** "Převzato z …" with the link to the original and the date of the copy. */
export function Provenance({ source, url }: { source: SourceInfo; url: string }) {
  const fictional = /smyšlen/i.test(source.name) || /example\.org/.test(url);
  return (
    <p className={styles.source} data-testid="provenance">
      <Icon name="doc" />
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

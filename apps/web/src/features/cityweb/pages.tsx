import { Glyph, Icon } from '@beroun/ui';
import { WeeklyQuestionCard } from '../voting/exports';
import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { contactFor, useCityData, useUpcomingEvents } from './data';
const PhotoStrip = lazy(() => import('../guide/PhotoStrip'));

import {
  fold,
  formatDate,
  formatEventTime,
  paragraphs,
  safeUrl,
  type ContentItem,
  type EventItem,
} from './model';
import { AppBox, AppLink, PageHead, Provenance, SearchBox, medvedLink } from './parts';
import { EventTicket } from '../../visual/EventTicket';
import { useMood } from '../../visual/mood';
import {
  TOWNSCAPE_CREDIT,
  Townscape,
  townscapeFrame,
  type TownscapeView,
} from '../../visual/Townscape';
import { KIND_LABELS } from './search';
import { TASKS } from './tasks';
import styles from './cityweb.module.css';

const STEP = 12;

/** Shows the first part of a long list and a button for more (hundreds of items stay light). */
function Paged<T>({
  items,
  render,
  className = styles.cards,
  empty,
}: {
  items: readonly T[];
  render: (item: T) => ReactNode;
  className?: string;
  empty: string;
}) {
  const [shown, setShown] = useState(STEP);
  if (!items.length) return <p className={styles.empty}>{empty}</p>;
  return (
    <>
      <ul className={className}>{items.slice(0, shown).map(render)}</ul>
      {shown < items.length ? (
        <p>
          <button type="button" className={styles.btn} onClick={() => setShown((n) => n + STEP)}>
            Ukázat další ({items.length - shown})
          </button>
        </p>
      ) : null}
    </>
  );
}

function Loading() {
  const { loaded, error } = useCityData();
  if (error) return <p className={styles.error}>{error}</p>;
  return loaded ? null : <p className={styles.meta}>Načítám…</p>;
}

function DateBadge({ iso }: { iso: string }) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return (
    <span className={styles.date} aria-hidden="true">
      {d.getDate()}.{d.getMonth() + 1}.
      <small>{d.toLocaleDateString('cs-CZ', { weekday: 'short' })}</small>
    </span>
  );
}

export function NewsCard({ item }: { item: ContentItem }) {
  return (
    <li className={styles.item}>
      <span className={styles.meta}>{formatDate(item.publishedAt)}</span>
      <h3>
        <Link to={`/p/${item.hash}`}>{item.title}</Link>
      </h3>
      {item.summary ? <p>{item.summary}</p> : null}
      <Provenance source={item.source} url={item.url} />
    </li>
  );
}

export function EventRow({ event }: { event: EventItem }) {
  return (
    <li className={styles.row} data-testid="event-row">
      <DateBadge iso={event.startsAt} />
      <span className={styles.rowTitle}>
        <Link to={`/akce/${event.hash}`}>{event.title}</Link>
        <br />
        <span className={styles.meta}>
          {formatEventTime(event.startsAt)}
          {event.place ? `, ${event.place}` : ''}
          {event.source ? ` · zdroj: ${event.source.name}` : ' · z platformy'}
        </span>
      </span>
    </li>
  );
}

// ------------------------------------------------------------------ home

const NEEDS = [
  {
    to: '/situace',
    icon: '📝',
    title: 'Potřebuju vyřídit',
    text: 'Občanka, pes, stavba, stěhování',
  },
  { to: '/aktuality', icon: '📣', title: 'Co se děje', text: 'Aktuality a akce ve městě' },
  { to: '/urad', icon: '💬', title: 'Chci se zeptat', text: 'Odbory, kontakty, rychlost odpovědí' },
  { to: '/pruvodce', icon: '🥾', title: 'Jsem tu na výletě', text: 'Co vidět a kam jít' },
] as const;

export function Home() {
  const { byKind } = useCityData();
  const news = byKind('news').slice(0, 3);
  const events = useUpcomingEvents().slice(0, 5);
  const mood = useMood();
  return (
    <>
      <section
        className={styles.hero}
        aria-labelledby="home-title"
        data-mood={mood}
        style={townscapeFrame(mood)}
      >
        <div className={`${styles.wrap} ${styles.heroInner}`}>
          <span className={styles.heroPlace}>
            <Icon name="pin" /> Brána do Českého krasu
          </span>
          <h1 id="home-title">Beroun</h1>
          <p>Co potřebuješ, najdeš na první pokus. Neoficiální demo nové tváře města.</p>
          <div className={styles.heroSearch}>
            <SearchBox />
          </div>
        </div>
        <div className={styles.heroArt}>
          <Townscape mood={mood} />
        </div>
        <small className={styles.heroCredit}>{TOWNSCAPE_CREDIT}</small>
      </section>
      <div className={`${styles.wrap} ${styles.main}`}>
        <nav className={styles.needs} aria-label="Co potřebuješ">
          {NEEDS.map((n) => (
            <Link key={n.to} to={n.to} className={styles.need}>
              <span className={styles.needIcon} aria-hidden="true">
                <Glyph symbol={n.icon} />
              </span>
              <span className={styles.needTitle}>{n.title}</span>
              <span className={styles.needText}>{n.text}</span>
            </Link>
          ))}
        </nav>
        <Suspense fallback={null}>
          <PhotoStrip title="Beroun a okolí" />
        </Suspense>

        <section aria-labelledby="often">
          <h2 id="often">Nejčastěji hledáš</h2>
          <ul className={styles.chips}>
            {TASKS.map((t) => (
              <li key={t.id}>
                <Link className={styles.chip} to={`/hledat?q=${encodeURIComponent(t.query)}`}>
                  {t.want}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className={styles.columns}>
          <section className={styles.stack} aria-labelledby="news-h">
            <div className={styles.sectionHead}>
              <h2 id="news-h">Aktuality</h2>
              <Link className={styles.more} to="/aktuality">
                Všechny aktuality
              </Link>
            </div>
            <Loading />
            {news.length ? (
              <ul className={`${styles.cards} ${styles.cards3}`}>
                {news.map((n) => (
                  <NewsCard key={n.hash} item={n} />
                ))}
              </ul>
            ) : (
              <p className={styles.empty}>Zatím tu nejsou žádné aktuality.</p>
            )}
          </section>
          <aside className={styles.stack} aria-label="Dnes a brzy">
            <section className={styles.stack} aria-labelledby="events-h">
              <div className={styles.sectionHead}>
                <h2 id="events-h">Nejbližší akce</h2>
                <Link className={styles.more} to="/akce">
                  Kalendář
                </Link>
              </div>
              {events.length ? (
                <ul className={styles.list}>
                  {events.map((e) => (
                    <EventRow key={e.hash} event={e} />
                  ))}
                </ul>
              ) : (
                <p className={styles.empty}>Zatím žádná akce v kalendáři.</p>
              )}
            </section>
            <WeeklyQuestionCard instance="beroun" compact />
            <AppBox />
          </aside>
        </div>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ search page

export function SearchPage() {
  const { index } = useCityData();
  const [params] = useSearchParams();
  const q = params.get('q') ?? '';
  const hits = useMemo(() => index.search(q, 100), [index, q]);
  return (
    <>
      <PageHead title="Hledání" motif="gate" />
      <div className={`${styles.wrap} ${styles.main}`}>
        <div className={styles.page}>
          <SearchBox key={q} initial={q} />
          <Loading />
          {q ? (
            <p className={styles.meta} role="status">
              {hits.length ? `Nalezeno: ${hits.length}` : 'Nic jsem nenašel.'}
            </p>
          ) : null}
          <ul className={styles.list} data-testid="search-results">
            {hits.map((h) => (
              <li key={h.doc.id} className={styles.row}>
                <span className={styles.kind}>{KIND_LABELS[h.doc.kind]}</span>
                <span className={styles.rowTitle}>
                  <Link to={h.doc.to}>{h.doc.title}</Link>
                  {h.doc.snippet ? (
                    <>
                      <br />
                      <span className={styles.meta}>{h.doc.snippet.slice(0, 180)}</span>
                    </>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
          {q ? (
            <p>
              <a className={`${styles.btn} ${styles.btnPrimary}`} href={medvedLink(q)}>
                <Icon name="bear" /> Zeptat se Medvěda
              </a>
            </p>
          ) : null}
        </div>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ life situations

export function Situations() {
  const { byKind } = useCityData();
  const items = byKind('lifeSituation');
  return (
    <>
      <PageHead
        title="Co potřebuju vyřídit"
        motif="gate"
        lead="Krátké návody: co potřebuješ, kam jít, kolik to stojí."
      />
      <div className={`${styles.wrap} ${styles.main}`}>
        <div className={styles.page}>
          <Loading />
          <Paged
            items={items}
            empty="Životní situace se načtou z webu města. Zatím tu žádné nejsou."
            render={(i) => (
              <li key={i.hash} className={styles.item}>
                <h3>
                  <Link to={`/p/${i.hash}`}>{i.title}</Link>
                </h3>
                {i.summary ? <p>{i.summary}</p> : null}
              </li>
            )}
          />
        </div>
      </div>
    </>
  );
}

/** Pulls the short guide out of the text of a situation. It guesses, and says so on the page. */
export function situationGuide(
  item: ContentItem,
  all: { forms: ContentItem[]; contacts: ContentItem[] },
) {
  const text = `${item.summary}\n${item.text}`;
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const needs = sentences.filter((s) => /potřebuj|doklad|přines|přilož|vezmi/i.test(s)).slice(0, 4);
  const cost = sentences.filter((s) => /\bKč\b|zdarma|bez poplatku|poplat/i.test(s)).slice(0, 3);
  const words = fold(item.title)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 5)
    .map((w) => w.slice(0, 5));
  const near = (c: ContentItem) => {
    const t = fold(`${c.title} ${c.summary}`);
    return words.some((w) => t.includes(w));
  };
  const contactByText = all.contacts.find((c) => {
    const name = fold(c.title).replace(/^.*?:\s*/, '');
    return name.length > 4 && fold(text).includes(name);
  });
  return {
    needs,
    cost,
    forms: all.forms.filter(near).slice(0, 3),
    contact: contactByText ?? all.contacts.find(near),
  };
}

export function ContentDetail() {
  const { hash } = useParams();
  const { content, byKind } = useCityData();
  const item = content.find((c) => c.hash === hash);
  const guide = useMemo(
    () =>
      item?.kind === 'lifeSituation'
        ? situationGuide(item, { forms: byKind('form'), contacts: byKind('contact') })
        : null,
    [item, byKind],
  );
  if (!item) {
    return (
      <div className={`${styles.wrap} ${styles.main}`}>
        <Loading />
        <p className={styles.empty}>Tuhle stránku jsem nenašel.</p>
        <Link to="/">Zpátky na úvod</Link>
      </div>
    );
  }
  const back = BACK[item.kind] ?? { to: '/', label: 'Úvod' };
  const kind =
    KIND_LABELS[(item.kind in KIND_LABELS ? item.kind : 'page') as keyof typeof KIND_LABELS];
  return (
    <>
      <PageHead
        title={item.title}
        back={back}
        kicker={`${kind}${item.publishedAt ? ` · ${formatDate(item.publishedAt)}` : ''}`}
        lead={item.summary || undefined}
        motif={MOTIF_OF_KIND[item.kind] ?? 'houses'}
      />
      <div className={`${styles.wrap} ${styles.main}`}>
        <article className={`${styles.page} ${styles.article}`}>
          {guide ? (
            <div className={styles.facts} data-testid="situation-guide">
              {guide.needs.length ? (
                <section className={`${styles.item} ${styles.fact}`}>
                  <h3>
                    <Icon name="doc" /> Co potřebuješ
                  </h3>
                  {guide.needs.map((n) => (
                    <p key={n}>{n}</p>
                  ))}
                </section>
              ) : null}
              {guide.cost.length ? (
                <section className={`${styles.item} ${styles.fact}`}>
                  <h3>
                    <Icon name="wallet" /> Kolik to stojí
                  </h3>
                  {guide.cost.map((n) => (
                    <p key={n}>{n}</p>
                  ))}
                </section>
              ) : null}
              {guide.forms.length ? (
                <section className={`${styles.item} ${styles.fact}`}>
                  <h3>
                    <Icon name="edit" /> Formulář
                  </h3>
                  {guide.forms.map((f) => (
                    <p key={f.hash}>
                      <Link to={`/p/${f.hash}`}>{f.title}</Link>
                    </p>
                  ))}
                </section>
              ) : null}
              {guide.contact ? (
                <section className={`${styles.item} ${styles.fact}`}>
                  <h3>
                    <Icon name="landmark" /> Kam jít a koho se zeptat
                  </h3>
                  <p>
                    <Link to={`/p/${guide.contact.hash}`}>{guide.contact.title}</Link>
                  </p>
                  <p>
                    <AppLink to="/app/urad/zeptej-se">Zeptat se</AppLink>
                  </p>
                </section>
              ) : null}
            </div>
          ) : null}
          {item.text ? (
            <div className={styles.prose}>
              {paragraphs(item.text).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          ) : null}
          <Provenance source={item.source} url={item.url} />
        </article>
      </div>
    </>
  );
}

const MOTIF_OF_KIND: Record<string, TownscapeView> = {
  lifeSituation: 'gate',
  form: 'gate',
  news: 'hill',
  contact: 'square',
  page: 'houses',
};

const BACK: Record<string, { to: string; label: string }> = {
  lifeSituation: { to: '/situace', label: 'Co potřebuju vyřídit' },
  news: { to: '/aktuality', label: 'Aktuality' },
  contact: { to: '/urad', label: 'Úřad a odbory' },
  form: { to: '/situace', label: 'Co potřebuju vyřídit' },
  page: { to: '/povinne', label: 'Stránky města' },
};

// ------------------------------------------------------------------ directory

function hoursOf(contact: ContentItem | undefined): string[] {
  if (!contact) return [];
  return paragraphs(`${contact.summary}\n${contact.text}`, 40)
    .filter((l) => /hodin|po\b|út\b|st\b|čt\b|pá\b|\d{1,2}[:.]\d{2}|tel|@|\+420/i.test(l))
    .slice(0, 5);
}

export function Directory() {
  const { departments, speed, byKind } = useCityData();
  const contacts = byKind('contact');
  const used = new Set<string>();
  const rows = departments.map((d) => {
    const contact = contactFor(contacts, d);
    if (contact) used.add(contact.hash);
    return { d, contact, speed: speed.find((s) => s.institution === d.id) };
  });
  const others = contacts.filter((c) => !used.has(c.hash));
  return (
    <>
      <PageHead
        title="Úřad a odbory"
        motif="square"
        lead="Co který odbor řeší, kontakty a úřední hodiny z webu města. U odboru vidíš, jak rychle odpovídá na veřejné dotazy."
      />
      <div className={`${styles.wrap} ${styles.main}`}>
        <div className={styles.page}>
          <Loading />
          <ul className={styles.cards} data-testid="departments">
            {rows.map(({ d, contact, speed: sp }) => (
              <li key={d.id} id={d.id} className={styles.item}>
                <h3>{d.name}</h3>
                {d.description ? <p>{d.description}</p> : null}
                {hoursOf(contact).map((l) => (
                  <p key={l} className={styles.meta}>
                    {l}
                  </p>
                ))}
                <p className={styles.speed} data-testid="dept-speed">
                  {sp && sp.answered > 0
                    ? `Odpovídá do ${durationShort(sp.medianSeconds ?? 0)} (odpovězeno ${sp.answered} z ${sp.asked} dotazů)`
                    : sp && sp.asked > 0
                      ? `Zatím neodpověděl na žádný z ${sp.asked} dotazů`
                      : 'Zatím nikdo nezeptal'}
                </p>
                <div className={styles.appActions}>
                  <AppLink to={`/app/urad/zeptej-se?odbor=${encodeURIComponent(d.id)}`} primary>
                    Zeptat se
                  </AppLink>
                  {contact ? (
                    <Link className={styles.btn} to={`/p/${contact.hash}`}>
                      Kontakt a hodiny
                    </Link>
                  ) : null}
                </div>
                {contact ? <Provenance source={contact.source} url={contact.url} /> : null}
              </li>
            ))}
          </ul>
          {others.length ? (
            <section className={styles.stack}>
              <h2>Další kontakty</h2>
              <Paged
                items={others}
                empty=""
                className={styles.list}
                render={(c) => (
                  <li key={c.hash} className={styles.row}>
                    <span className={styles.rowTitle}>
                      <Link to={`/p/${c.hash}`}>{c.title}</Link>
                    </span>
                    <a href={safeUrl(c.url)} target="_blank" rel="noreferrer noopener">
                      Originál
                    </a>
                  </li>
                )}
              />
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}

function durationShort(seconds: number): string {
  if (seconds < 90) return 'chvíle';
  if (seconds < 5400) return `${Math.round(seconds / 60)} min`;
  if (seconds < 86400 * 1.5) return `${Math.round(seconds / 3600)} h`;
  return `${Math.round(seconds / 86400)} dnů`;
}

// ------------------------------------------------------------------ news and events

export function News() {
  const { byKind } = useCityData();
  return (
    <>
      <PageHead
        title="Aktuality"
        motif="hill"
        lead="Co je ve městě nového. Převzaté z webu města, u každé zprávy je odkaz na originál."
      />
      <div className={`${styles.wrap} ${styles.main}`}>
        <div className={styles.page}>
          <Loading />
          <Paged
            items={byKind('news')}
            empty="Zatím tu nejsou žádné aktuality."
            render={(i) => <NewsCard key={i.hash} item={i} />}
          />
        </div>
      </div>
    </>
  );
}

export function Events() {
  const events = useUpcomingEvents();
  return (
    <>
      <PageHead
        title="Akce"
        motif="square"
        lead="Akce města, muzea a spolků z platformy i převzaté z webu města. „Jdu taky“ zvládneš v aplikaci."
      />
      <div className={`${styles.wrap} ${styles.main}`}>
        <div className={styles.page}>
          <Loading />
          <Paged
            items={events}
            className={styles.list}
            empty="Zatím žádná akce v kalendáři."
            render={(e) => <EventRow key={e.hash} event={e} />}
          />
          <p>
            <AppLink to="/app/kalendar" primary>
              Otevřít kalendář v aplikaci
            </AppLink>
          </p>
        </div>
      </div>
    </>
  );
}

export function EventDetail() {
  const { hash } = useParams();
  const { events } = useCityData();
  const e = events.find((x) => x.hash === hash);
  if (!e) {
    return (
      <div className={`${styles.wrap} ${styles.main}`}>
        <Loading />
        <p className={styles.empty}>Tuhle akci jsem nenašel.</p>
        <Link to="/akce">Všechny akce</Link>
      </div>
    );
  }
  return (
    <>
      <PageHead
        title={e.title}
        back={{ to: '/akce', label: 'Akce' }}
        kicker="Akce"
        motif="square"
      />
      <div className={`${styles.wrap} ${styles.main}`}>
        <article className={`${styles.page} ${styles.article}`}>
          <EventTicket
            startsAt={e.startsAt}
            when={`${formatEventTime(e.startsAt)}${e.endsAt ? ` až ${formatEventTime(e.endsAt)}` : ''}`}
            where={e.place || undefined}
          />
          {e.text ? (
            <div className={styles.prose}>
              {paragraphs(e.text).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          ) : null}
          {e.source ? (
            <Provenance source={e.source} url={e.source.url} />
          ) : (
            <p className={styles.source}>Z platformy: akci přidal člověk nebo spolek v aplikaci.</p>
          )}
          <p>
            <AppLink to={`/app/kalendar/akce/${e.hash}`} primary>
              Jdu taky (v aplikaci)
            </AppLink>
          </p>
        </article>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ board and resolutions

function LinkRows({ items, empty }: { items: ContentItem[]; empty: string }) {
  return (
    <Paged
      items={items}
      empty={empty}
      className={styles.list}
      render={(i) => (
        // Official notice board: title, date and link. Nothing else, on purpose.
        <li key={i.hash} className={styles.row} data-testid="board-row">
          <span className={styles.meta}>{formatDate(i.publishedAt)}</span>
          <span className={styles.rowTitle}>{i.title}</span>
          <a href={safeUrl(i.url)} target="_blank" rel="noreferrer noopener">
            Originál
          </a>
        </li>
      )}
    />
  );
}

export function Board() {
  const { byKind } = useCityData();
  return (
    <>
      <PageHead
        title="Úřední deska"
        motif="houses"
        lead="Jen název, datum a odkaz na originál. Víc tu nic není."
      />
      <div className={`${styles.wrap} ${styles.main}`}>
        <div className={styles.page}>
          <Loading />
          <LinkRows items={byKind('board')} empty="Zatím tu nejsou žádné dokumenty." />
          <h2>Usnesení rady a zastupitelstva</h2>
          <LinkRows items={byKind('resolution')} empty="Zatím tu nejsou žádná usnesení." />
        </div>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ numbers (Hlídač státu)

const CZK = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 });

export function parseContract(item: ContentItem) {
  const value = /Hodnota bez DPH:\s*([\d\s]+)\s*Kč/.exec(item.summary);
  const party = /Protistrana:\s*([^.]+?)(?:\.\s|$)/.exec(item.summary);
  return {
    value: value ? Number(value[1]!.replace(/\s/g, '')) : null,
    party: party?.[1]?.trim() ?? '',
  };
}

export function Numbers() {
  const { byKind } = useCityData();
  // Only items with their own link are shown: the licence demands the source at every item.
  const items = byKind('openData').filter((i) => /^https?:\/\//.test(i.url));
  const parsed = items.map((i) => ({ i, ...parseContract(i) }));
  const withValue = parsed.filter((p) => p.value !== null);
  const total = withValue.reduce((sum, p) => sum + (p.value ?? 0), 0);
  return (
    <>
      <PageHead
        title="Město v číslech"
        motif="hill"
        lead="Smlouvy a zakázky města z Hlídače státu. U každé položky je zdroj s odkazem."
      />
      <div className={`${styles.wrap} ${styles.main}`}>
        <div className={styles.page}>
          <Loading />
          {items.length ? (
            <p className={styles.item} data-testid="numbers-total">
              <strong>{items.length}</strong> načtených smluv
              {withValue.length ? `, dohromady ${CZK.format(total)} Kč bez DPH` : ''}. Jde jen o
              načtený vzorek, ne o celé hospodaření města.
            </p>
          ) : null}
          <Paged
            items={parsed}
            className={styles.list}
            empty="Data o smlouvách se načtou z Hlídače státu (potřebují klíč). Zatím tu nejsou."
            render={({ i, value, party }) => (
              <li key={i.hash} className={styles.row} data-testid="contract-row">
                <span className={styles.meta}>{formatDate(i.publishedAt)}</span>
                <span className={styles.rowTitle}>
                  {i.title}
                  {party ? (
                    <>
                      <br />
                      <span className={styles.meta}>Protistrana: {party}</span>
                    </>
                  ) : null}
                </span>
                <strong>{value !== null ? `${CZK.format(value)} Kč` : ''}</strong>
                <span className={styles.source}>
                  Zdroj:{' '}
                  <a href={safeUrl(i.url)} target="_blank" rel="noreferrer noopener">
                    {i.source.name}
                  </a>
                  {i.source.license ? ` (${i.source.license})` : ''}
                </span>
              </li>
            )}
          />
        </div>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ organisations

const ORG_KINDS = new Set(['library', 'museum', 'other', 'school']);

export function Organizations() {
  const { institutions, byKind } = useCityData();
  const contacts = byKind('contact');
  const orgs = institutions.filter((i) => ORG_KINDS.has(i.kind));
  return (
    <>
      <PageHead
        title="Organizace města"
        motif="square"
        lead="Knihovna, muzeum, kulturní centrum a další. Každá má v aplikaci svůj prostor."
      />
      <div className={`${styles.wrap} ${styles.main}`}>
        <div className={styles.page}>
          <Loading />
          {orgs.length ? (
            <ul className={styles.cards} data-testid="organizations">
              {orgs.map((o) => {
                const contact = contactFor(contacts, o);
                return (
                  <li key={o.id} className={styles.item}>
                    <h3>{o.name}</h3>
                    {o.description ? <p>{o.description}</p> : null}
                    {contact ? (
                      <p>
                        <Link to={`/p/${contact.hash}`}>Kontakt a otevírací doba</Link>
                      </p>
                    ) : null}
                    <div className={styles.appActions}>
                      <AppLink to={`/app/spolky/${encodeURIComponent(o.id)}`} primary>
                        Jejich prostor v aplikaci
                      </AppLink>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={styles.empty}>Organizace města se zatím nenačetly.</p>
          )}
        </div>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ mandatory information

export function Mandatory() {
  const { byKind } = useCityData();
  const pages = byKind('page');
  return (
    <>
      <PageHead
        title="Povinně zveřejňované informace"
        motif="houses"
        lead="Seznam odkazů na původní stránky města."
      />
      <div className={`${styles.wrap} ${styles.main}`}>
        <div className={styles.page}>
          <Loading />
          <Paged
            items={pages}
            className={styles.list}
            empty="Zatím tu nejsou žádné stránky."
            render={(p) => (
              <li key={p.hash} className={styles.row}>
                <span className={styles.rowTitle}>
                  <Link to={`/p/${p.hash}`}>{p.title}</Link>
                </span>
                <a href={safeUrl(p.url)} target="_blank" rel="noreferrer noopener">
                  Originál
                </a>
              </li>
            )}
          />
        </div>
      </div>
    </>
  );
}

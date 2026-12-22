import { useCallback, useSyncExternalStore } from 'react';
import { LANGS, type Lang, type Text2 } from './types';

const KEY = 'beroun-guide-lang';
const listeners = new Set<() => void>();

function detect(): Lang {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored && (LANGS as readonly string[]).includes(stored)) return stored as Lang;
  } catch {
    /* storage may be blocked */
  }
  return typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('cs')
    ? 'cs'
    : 'en';
}

let current: Lang = detect();

export function setLang(lang: Lang) {
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* storage may be blocked */
  }
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
  for (const listener of listeners) listener();
}

export function useLang(): Lang {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => 'cs',
  );
}

/** Texts of the interface. German is prepared and falls back to English. */
export const STRINGS = {
  title: { cs: 'Průvodce Berounskem', en: 'Guide to the Beroun district' },
  heroTitle: { cs: 'Kam na Berounsko?', en: 'Where to in the Beroun district?' },
  heroText: {
    cs: 'Hrady, jeskyně, vyhlídky a řeka. Řekni, kdo jsi, a poradíme ti. Žádná registrace.',
    en: 'Castles, caves, viewpoints and a river. Tell us who you are and we will suggest. No sign-up.',
  },
  whoAreYou: { cs: 'Kdo jsi?', en: 'Who are you?' },
  tips: { cs: 'Tipy pro tebe', en: 'Tips for you' },
  trips: { cs: 'Hotové výlety', en: 'Ready-made trips' },
  allPlaces: { cs: 'Všechna místa', en: 'All places' },
  places: { cs: 'místa', en: 'places' },
  map: { cs: 'Mapa', en: 'Map' },
  mapOfDistrict: { cs: 'Mapa okresu', en: 'Map of the district' },
  list: { cs: 'Seznam', en: 'List' },
  saved: { cs: 'Uložené', en: 'Saved' },
  savedEmpty: {
    cs: 'Zatím nemáš nic uložené. U místa nebo výletu klepni na „Uložit“.',
    en: 'Nothing saved yet. Tap “Save” on a place or a trip.',
  },
  savedNote: {
    cs: 'Uložené věci jsou jen v tomhle zařízení a jdou otevřít i bez signálu.',
    en: 'Saved items live only on this device and open without a signal.',
  },
  save: { cs: 'Uložit', en: 'Save' },
  unsave: { cs: 'Uloženo', en: 'Saved' },
  share: { cs: 'Sdílet', en: 'Share' },
  linkCopied: { cs: 'Odkaz je zkopírovaný.', en: 'Link copied.' },
  back: { cs: 'Zpět', en: 'Back' },
  search: { cs: 'Hledat místo', en: 'Search a place' },
  nothingFound: { cs: 'Nic jsme nenašli.', en: 'Nothing found.' },
  layers: { cs: 'Vrstvy mapy', en: 'Map layers' },
  onlyMyGroup: { cs: 'Jen pro mou skupinu', en: 'Only for my group' },
  heritage: { cs: 'Památky', en: 'Heritage' },
  nature: { cs: 'Příroda', en: 'Nature' },
  culture: { cs: 'Kultura a zábava', en: 'Culture and fun' },
  transport: { cs: 'Doprava', en: 'Transport' },
  halfDay: { cs: 'půldenní', en: 'half-day' },
  fullDay: { cs: 'celodenní', en: 'full-day' },
  easy: { cs: 'lehký', en: 'easy' },
  medium: { cs: 'střední', en: 'medium' },
  hard: { cs: 'náročný', en: 'demanding' },
  hours: { cs: 'hod.', en: 'h' },
  kmEstimate: { cs: 'asi {n} km (odhad)', en: 'about {n} km (estimate)' },
  stops: { cs: 'Zastávky', en: 'Stops' },
  getThere: { cs: 'Jak se tam dostat', en: 'Getting there' },
  departures: { cs: 'Nejbližší odjezdy z', en: 'Next departures from' },
  noTimetable: {
    cs: 'Jízdní řády tu zatím nejsou načtené.',
    en: 'Timetables are not loaded here yet.',
  },
  searchConnection: { cs: 'Vyhledat spojení', en: 'Search a connection' },
  fromPrague: {
    cs: 'Z Prahy: vlak S7 (Praha hl.n. – Karlštejn – Srbsko – Beroun).',
    en: 'From Prague: train S7 (Praha hl.n. – Karlštejn – Srbsko – Beroun).',
  },
  officialSite: { cs: 'Oficiální stránky', en: 'Official website' },
  noOfficialSite: {
    cs: 'Oficiální stránky zatím nemáme ověřené.',
    en: 'We have not verified an official website yet.',
  },
  hoursNote: {
    cs: 'Otevírací dobu a ceny najdeš jen u provozovatele. Tady je neuvádíme.',
    en: 'Opening hours and prices are only with the operator. We do not list them here.',
  },
  nearby: { cs: 'Poblíž', en: 'Nearby' },
  events: { cs: 'Akce v okolí', en: 'Events around' },
  noEvents: { cs: 'V okolí teď není žádná akce.', en: 'No events nearby right now.' },
  badge: { cs: 'Odznak k získání', en: 'Badge to earn' },
  noBadge: {
    cs: 'K tomuhle místu teď není žádná výzva s odznakem.',
    en: 'There is no badge challenge for this place right now.',
  },
  openBadges: { cs: 'Otevřít odznaky', en: 'Open badges' },
  photoBy: { cs: 'Foto', en: 'Photo' },
  practical: { cs: 'Prakticky', en: 'Practical' },
  noPhoto: {
    cs: 'Místo bez fotky z volného zdroje: ilustrace.',
    en: 'No free-licence photo: an illustration.',
  },
  askBear: { cs: 'Zeptej se Medvěda', en: 'Ask the Bear' },
  askBearSoon: {
    cs: 'Medvěd tu ještě není. Až přijde, odpoví ti na dotazy o tomhle místě.',
    en: 'The Bear is not here yet. Once it arrives it will answer your questions about this place.',
  },
  outside: { cs: 'Za hranicí okresu', en: 'Outside the district' },
  outsideText: {
    cs: 'Křivoklát a Zbiroh turisté s Berounskem často spojují, ale do okresu Beroun nepatří. Tady je nenajdeš.',
    en: 'Křivoklát and Zbiroh are often linked to the Beroun area by tourists but are outside the Beroun district. You will not find them here.',
  },
  language: { cs: 'Jazyk', en: 'Language' },
  germanSoon: { cs: 'Němčina přijde později', en: 'German comes later' },
  source: { cs: 'Zdroje', en: 'Sources' },
  locationEstimate: {
    cs: 'Poloha je přibližná.',
    en: 'The location is approximate.',
  },
  notFound: { cs: 'Tohle místo neznáme.', en: 'We do not know this place.' },
  tripNotFound: { cs: 'Tenhle výlet neznáme.', en: 'We do not know this trip.' },
  mapFor: { cs: 'Mapa výletu', en: 'Trip map' },
  openMapPlace: { cs: 'Ukázat na mapě', en: 'Show on map' },
  stopsOnMap: {
    cs: 'Čárkovaná čára spojuje zastávky vzdušnou čarou, ne po trase.',
    en: 'The dashed line joins the stops as the crow flies, not along the route.',
  },
  home: { cs: 'Úvod', en: 'Home' },
  navLabel: { cs: 'Průvodce', en: 'Guide' },
} satisfies Record<string, Text2>;

export type StringKey = keyof typeof STRINGS;

/** Translate: `t('save')`. Placeholders `{n}` are replaced from `vars`. */
export function useT() {
  const lang = useLang();
  const t = useCallback(
    (key: StringKey, vars?: Record<string, string | number>) => {
      const entry: Text2 = STRINGS[key];
      let text = lang === 'cs' ? entry.cs : entry.en;
      if (vars) for (const [k, v] of Object.entries(vars)) text = text.replace(`{${k}}`, String(v));
      return text;
    },
    [lang],
  );
  return { t, lang };
}

if (typeof document !== 'undefined') document.documentElement.lang = current;

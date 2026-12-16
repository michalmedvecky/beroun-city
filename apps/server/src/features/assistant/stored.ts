/**
 * Stored answers (připravené odpovědi): about 30 questions with answers and
 * sources, so that the presentation works without the API, after the daily
 * cap and after the per-identity limit. They were written by hand from the
 * research of public data (docs/pruzkum/verejna-data.md, status 15. 12. 2026,
 * only facts marked as verified there) and from what the demo itself does.
 * The interface and the x-ray say that such an answer is a stored one.
 */
import { stems } from './czech.js';

export interface StoredSource {
  title: string;
  url: string;
}

export interface StoredAnswer {
  id: string;
  question: string;
  /** Other ways to ask, for matching. */
  also?: string[];
  answer: string;
  sources: StoredSource[];
}

const PID_S7: StoredSource = {
  title: 'PID: linka S7',
  url: 'https://pid.cz/?s=S7&line_cid=1007',
};
const PID_S70: StoredSource = {
  title: 'PID: linka S70',
  url: 'https://pid.cz/?s=S70&line_cid=1070',
};
const PID_TRAINS: StoredSource = {
  title: 'PID: jízdní řády podle linek, železnice',
  url: 'https://pid.cz/jizdni-rady-podle-linek/zeleznice/',
};
const MUSEUM: StoredSource = { title: 'Muzeum Českého krasu', url: 'http://muzeum-beroun.cz/' };
const INFOCENTRE: StoredSource = {
  title: 'Infocentrum Beroun',
  url: 'https://infocentrumberoun.cz/',
};
const DISTRICT: StoredSource = {
  title: 'Wikipedie: Beroun District (seznam obcí)',
  url: 'https://en.wikipedia.org/wiki/Beroun_District',
};
const RESEARCH_NOTE = ' Stav podle průzkumu veřejných dat k 15. 12. 2026, ověř si to u zdroje.';

const app = (title: string, path: string): StoredSource => ({
  title: `Aplikace dema: ${title}`,
  url: path,
});

export const STORED_ANSWERS: readonly StoredAnswer[] = [
  {
    id: 'train-karlstejn',
    question: 'Jak se dostanu z Prahy vlakem na Karlštejn?',
    also: ['vlak na hrad Karlštejn', 'výlet vlakem z Prahy'],
    answer:
      'Jeď linkou S7 z Prahy hlavního nádraží přes Smíchov, Radotín, Černošice, Dobřichovice a Řevnice až do stanice Karlštejn. Od nádraží se na hrad dá dojít pěšky.' +
      RESEARCH_NOTE,
    sources: [PID_S7],
  },
  {
    id: 'train-s7',
    question: 'Kudy jezdí vlak S7?',
    also: ['trasa linky S7', 'zastávky S7', 'kudy jede S7'],
    answer:
      'S7 jede z Prahy hlavního nádraží přes Smíchov, Radotín, Černošice, Dobřichovice, Řevnice, Zadní Třebaň, Karlštejn a Srbsko do Berouna.' +
      RESEARCH_NOTE,
    sources: [PID_S7],
  },
  {
    id: 'train-s70',
    question: 'Kam jezdí vlak S70 z Berouna?',
    also: ['vlak do Hořovic', 'vlak do Zdic', 'vlak do Králova Dvora'],
    answer:
      'S70 jede z Berouna přes Králův Dvůr, Králův Dvůr-Popovice, Zdice, Stašov, Praskolesy, Hořovice a Cerhovice do Kařeze.' +
      RESEARCH_NOTE,
    sources: [PID_S70],
  },
  {
    id: 'train-s6',
    question: 'Kam jezdí vlak S6?',
    also: ['vlak do Berouna-Závodí', 'vlak přes Loděnici'],
    answer:
      'S6 jede z Prahy-Smíchova přes Hlubočepy, Řeporyje, Rudnou u Prahy, Nučice, Loděnici a Vráž u Berouna do stanice Beroun-Závodí.' +
      RESEARCH_NOTE,
    sources: [{ title: 'PID: linka S6', url: 'https://pid.cz/?s=S6&line_cid=1006' }],
  },
  {
    id: 'train-lines',
    question: 'Jaké vlaky jezdí z Berouna?',
    also: [
      'vlakové linky Beroun',
      'vlak do Rakovníka',
      'vlak do Strakonic',
      'vlak do Českých Budějovic',
    ],
    answer:
      'Z Berouna jezdí linky S6, S7 a S70, dál S60 do Strakonic, S75 do Rakovníka a rychlík R26 mezi Prahou a Českými Budějovicemi.' +
      RESEARCH_NOTE,
    sources: [PID_TRAINS],
  },
  {
    id: 'city-bus',
    question: 'Jezdí v Berouně městská hromadná doprava?',
    also: ['MHD Beroun', 'městský autobus', 'linka 861', 'linka 862'],
    answer:
      'Ano, městské linky 861 a 862 jezdí po okruzích od autobusového nádraží ve všední dny. Jsou součástí PID od 1. 4. 2022.' +
      RESEARCH_NOTE,
    sources: [
      {
        title: 'PID: nové linky MHD v Berouně od 1. 4. 2022',
        url: 'https://pid.cz/nove-linky-mhd-v-beroune-od-01-04-2022/',
      },
    ],
  },
  {
    id: 'pid-opendata',
    question: 'Jsou jízdní řády PID otevřená data?',
    also: ['GTFS PID', 'data jízdních řádů'],
    answer:
      'Ano. PID dává jízdní řády jako soubor GTFS na 14 dní dopředu pod licencí CC BY 4.0, generuje se každý den ráno.' +
      RESEARCH_NOTE,
    sources: [{ title: 'PID: otevřená data', url: 'https://pid.cz/o-systemu/opendata/' }],
  },
  {
    id: 'museum-hours',
    question: 'Kdy má otevřeno Muzeum Českého krasu a kolik stojí vstupné?',
    also: ['otevírací doba muzea', 'vstupné muzeum Beroun'],
    answer:
      'Muzeum Českého krasu má otevřeno od úterý do soboty od 9 do 17 hodin, základní vstupné je 80 Kč.' +
      RESEARCH_NOTE,
    sources: [MUSEUM],
  },
  {
    id: 'geopark',
    question: 'Co je Geopark Barrandien u muzea?',
    also: ['venkovní expozice muzea', 'geopark Beroun'],
    answer:
      'Je to venkovní expozice Muzea Českého krasu o geologii. Otevřená je od dubna do října.' +
      RESEARCH_NOTE,
    sources: [MUSEUM],
  },
  {
    id: 'museum-calendar',
    question: 'Má muzeum kalendář akcí, který si můžu přidat do telefonu?',
    also: ['iCal muzeum', 'akce muzea'],
    answer:
      'Ano, Muzeum Českého krasu má na webu RSS a kalendář iCal. Je to jediný ověřený strojově čitelný kalendář akcí instituce v Berouně.' +
      RESEARCH_NOTE,
    sources: [MUSEUM],
  },
  {
    id: 'news-rss',
    question: 'Kde najdu aktuality města?',
    also: ['novinky z města', 'RSS města Beroun'],
    answer:
      'Aktuality jsou na webu města a jdou odebírat přes RSS. V demu je najdeš v Dnes v Berouně.' +
      RESEARCH_NOTE,
    sources: [
      { title: 'Web města Beroun: RSS aktualit', url: 'https://www.mesto-beroun.cz/api/rss/' },
      app('Dnes v Berouně', '/app/dnes'),
    ],
  },
  {
    id: 'resolutions',
    question: 'Kde najdu usnesení rady a zastupitelstva?',
    also: ['rozhodnutí rady města', 'zápisy zastupitelstva'],
    answer:
      'Usnesení rady a zastupitelstva jsou na webu města jako PDF, dají se filtrovat podle orgánu.' +
      RESEARCH_NOTE,
    sources: [
      {
        title: 'Web města Beroun: usnesení',
        url: 'https://www.mesto-beroun.cz/mesto-a-urad/rada-a-zastupitelstvo-mesta/usneseni/',
      },
    ],
  },
  {
    id: 'infocentre',
    question: 'Co najdu v infocentru?',
    also: ['turistické informace Beroun', 'ubytování Beroun', 'vstupenky Beroun'],
    answer:
      'Infocentrum má na webu turistické zajímavosti, ubytování, gastronomii, tipy na výlety, dopravu, kalendář akcí a prodej vstupenek.' +
      RESEARCH_NOTE,
    sources: [INFOCENTRE],
  },
  {
    id: 'district-count',
    question: 'Kolik obcí má okres Beroun?',
    also: ['obce okresu Beroun'],
    answer:
      'Okres Beroun má 85 obcí, mezi nimi Beroun, Hořovice, Králův Dvůr, Zdice a Žebrák.' +
      RESEARCH_NOTE,
    sources: [DISTRICT],
  },
  {
    id: 'krivoklat',
    question: 'Patří Křivoklát do okresu Beroun?',
    also: ['Křivoklát okres', 'Zbiroh okres Beroun'],
    answer: 'Ne. Křivoklát ani Zbiroh mezi 85 obcemi okresu Beroun nejsou.' + RESEARCH_NOTE,
    sources: [DISTRICT],
  },
  {
    id: 'contracts',
    question: 'Kde zjistím, jaké smlouvy město uzavřelo?',
    also: ['smlouvy města', 'registr smluv', 'kam jdou peníze města'],
    answer:
      'Smlouvy veřejných institucí jsou v registru smluv, který vydává i měsíční výpisy jako otevřená data. Přehledně je ukazuje i Hlídač státu.' +
      RESEARCH_NOTE,
    sources: [{ title: 'Registr smluv: otevřená data', url: 'https://data.smlouvy.gov.cz/' }],
  },
  {
    id: 'ask-townhall',
    question: 'Jak se zeptám radnice?',
    also: ['dotaz na úřad', 'napsat úřadu', 'zeptat se města'],
    answer:
      'V části Úřad klepni na Zeptej se radnice. Dotaz i odpověď jsou veřejné, takže pomůžou i ostatním. Soukromou věc řeš jako případ.',
    sources: [app('Zeptej se radnice', '/app/urad/zeptej-se')],
  },
  {
    id: 'defect',
    question: 'Jak nahlásím závadu, třeba díru v silnici?',
    also: ['nahlásit rozbitou lampu', 'hlášení závady', 'díra v chodníku'],
    answer:
      'Otevři Závady, klepni na nahlášení, vyfoť to a označ místo na mapě. Stav závady pak uvidíš na veřejné mapě.',
    sources: [app('Závady', '/app/zavady')],
  },
  {
    id: 'events',
    question: 'Co se v Berouně děje tento víkend?',
    also: ['akce v Berouně', 'kalendář akcí', 'kam o víkendu'],
    answer:
      'Akce najdeš v Kalendáři v aplikaci, včetně akcí převzatých z webů města a muzea. Medvěd ti bez spojení s AI aktuální program neřekne.',
    sources: [app('Kalendář', '/app/kalendar')],
  },
  {
    id: 'vote',
    question: 'Jak můžu hlasovat v otázce týdne?',
    also: ['hlasování', 'otázka týdne', 'participativní rozpočet'],
    answer:
      'Otevři Rozhodování a vyber otázku týdne. Hlasovat můžeš podle toho, jak jsi ověřený. Výsledek se ukáže, až hlasuje dost lidí.',
    sources: [app('Rozhodování', '/app/rozhodovani')],
  },
  {
    id: 'borrow',
    question: 'Jak si půjčím vrtačku od sousedů?',
    also: ['půjčit si věc', 'sousedská výpůjčka', 'nabídky sousedů'],
    answer:
      'V části Sousedé najdeš nabídky půjčím, daruju a prodám. Domluva pak běží v soukromé zprávě.',
    sources: [app('Sousedé', '/app/sousede')],
  },
  {
    id: 'message',
    question: 'Jak pošlu někomu soukromou zprávu?',
    also: ['napsat zprávu', 'soukromá konverzace'],
    answer:
      'Ve Zprávách si otevři konverzaci s kámošem. Pozor, v demu zprávy nejsou šifrované, rentgen to říká.',
    sources: [app('Zprávy', '/app/zpravy')],
  },
  {
    id: 'verify',
    question: 'Jak se ověřím, že bydlím v Berouně?',
    also: ['ověření identity', 'stát se občanem v aplikaci'],
    answer:
      'V části Já a ověření si vybereš způsob ověření. V demu je ověření jen naoko, jedním klepnutím.',
    sources: [app('Já a ověření', '/app/identita')],
  },
  {
    id: 'medved-sources',
    question: 'Odkud bere Medvěd odpovědi?',
    also: ['jak funguje Medvěd', 'co umí Medvěd'],
    answer:
      'Z veřejných podkladů: převzatého obsahu webu města, veřejných dotazů a odpovědí radnice, kalendáře, míst a otevřených dat. Ke každé odpovědi dá zdroj. Když neví, řekne to a pošle tě na radnici.',
    sources: [app('Medvěd', '/app/medved')],
  },
  {
    id: 'official',
    question: 'Je tohle oficiální aplikace města?',
    also: ['oficiální web města', 'kdo provozuje tuto aplikaci'],
    answer:
      'Ne. Je to neoficiální demo otevřené městské platformy pro prezentaci radě města. Obsah převzatý z webu města je jen pro uzavřené demo.',
    sources: [app('Web dema', '/')],
  },
  {
    id: 'hidden-post',
    question: 'Proč je příspěvek schovaný za upozornění?',
    also: ['štítek moderátora', 'skrytý příspěvek', 'moderace'],
    answer:
      'Moderátor mu dal štítek, třeba urážka nebo politická propagace. Příspěvek nemaže, jen ho schová, a ty si ho můžeš zobrazit. Autor se může odvolat k člověku.',
    sources: [app('Moderace', '/app/moderace')],
  },
  {
    id: 'kids-trip',
    question: 'Kam vyrazit s dětmi na výlet na Berounsku?',
    also: ['výlet s dětmi', 'kam s dětmi'],
    answer:
      'Tipy pro rodiny s dětmi najdeš v průvodci okresem, například Koněpruské jeskyně, Městskou horu s rozhlednou nebo Geopark Barrandien u muzea.',
    sources: [app('Průvodce okresem', '/pruvodce')],
  },
  {
    id: 'badges',
    question: 'Jak získám odznak?',
    also: ['odznaky a výzvy', 'sbírat odznaky'],
    answer: 'V části Odznaky a výzvy splníš výzvu nebo navštívíš místo a odznak se ti uloží.',
    sources: [app('Odznaky a výzvy', '/app/odznaky')],
  },
  {
    id: 'clubs',
    question: 'Jak najdu sportovní kroužek pro dítě?',
    also: ['spolky v Berouně', 'kroužky', 'přihláška do spolku'],
    answer: 'Spolky a jejich kroužky najdeš v části Spolky, přihlásit se dá tamtéž.',
    sources: [app('Spolky', '/app/spolky')],
  },
  {
    id: 'alerts',
    question: 'Jak se dozvím o krizové situaci, třeba o povodni?',
    also: ['krizové upozornění', 'povodeň Beroun', 'varování'],
    answer:
      'Krizová upozornění vydává radnice a aplikace je ukáže nahoře na každé obrazovce. Přehled je v části Upozornění.',
    sources: [app('Upozornění', '/app/upozorneni')],
  },
];

export interface StoredMatch {
  answer: StoredAnswer;
  score: number;
}

const prepared = STORED_ANSWERS.map((answer) => ({
  answer,
  variants: [answer.question, ...(answer.also ?? [])].map((text) => new Set(stems(text))),
}));

function overlap(a: Set<string>, b: Set<string>): number {
  let n = 0;
  for (const s of a) if (b.has(s)) n += 1;
  return n;
}

/** The stored answer that fits the question, or null when none fits well enough. */
export function matchStored(question: string, minScore = 0.6): StoredMatch | null {
  const asked = new Set(stems(question));
  if (asked.size === 0) return null;
  let best: StoredMatch | null = null;
  for (const { answer, variants } of prepared) {
    for (const variant of variants) {
      if (variant.size === 0) continue;
      const shared = overlap(asked, variant);
      // Both ways: most of what was asked, and much of the stored question.
      const score = (shared / asked.size) * 0.6 + (shared / variant.size) * 0.4;
      if (!best || score > best.score) best = { answer, score };
    }
  }
  return best && best.score >= minScore ? best : null;
}

export function storedById(id: string): StoredAnswer | undefined {
  return STORED_ANSWERS.find((a) => a.id === id);
}

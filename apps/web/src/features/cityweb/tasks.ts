/**
 * Ten everyday tasks the city web must make easy (brief, "Hotovo, když").
 * Each one is done by one search, or by at most three taps. The e2e test walks
 * through this list, so the list is data, not prose.
 */
export interface CityTask {
  id: string;
  /** What the person wants, as they would say it. */
  want: string;
  /** What to type (also the chip on the home page). */
  query: string;
  /** Typed with typos and no diacritics on purpose. */
  typed: string;
  /** Part of the title of the result that solves it. */
  resultTitle: string;
}

export const TASKS: readonly CityTask[] = [
  {
    id: 'obcanka',
    want: 'Vyřídit občanku',
    query: 'občanský průkaz',
    typed: 'obcanku',
    resultTitle: 'Občanský průkaz',
  },
  {
    id: 'pes',
    want: 'Poplatek za psa',
    query: 'poplatek za psa',
    typed: 'poplatek za psa',
    resultTitle: 'Poplatek za psa',
  },
  {
    id: 'doprava',
    want: 'Kontakt na odbor dopravy',
    query: 'odbor dopravy',
    typed: 'odbor dopravi',
    resultTitle: 'Odbor dopravy',
  },
  {
    id: 'hodiny',
    want: 'Kdy je otevřeno',
    query: 'úřední hodiny',
    typed: 'uredni hodiny',
    resultTitle: 'Úřední hodiny',
  },
  {
    id: 'vikend',
    want: 'Co je o víkendu',
    query: 'víkend',
    typed: 'vikend',
    resultTitle: 'víkend',
  },
  {
    id: 'parkovani',
    want: 'Parkovací karta pro rezidenty',
    query: 'parkovací karta',
    typed: 'parkovaci karta',
    resultTitle: 'Parkovací karta',
  },
  {
    id: 'odpad',
    want: 'Svoz odpadu',
    query: 'svoz odpadu',
    typed: 'svoz odpadu',
    resultTitle: 'Svoz odpadu',
  },
  {
    id: 'formular',
    want: 'Žádost o dotaci pro spolek',
    query: 'žádost o dotaci',
    typed: 'zadost o dotaci',
    resultTitle: 'Žádost o dotaci',
  },
  {
    id: 'stavba',
    want: 'Ohlásit drobnou stavbu',
    query: 'pergola',
    typed: 'pergoli',
    resultTitle: 'pergol',
  },
  {
    id: 'deska',
    want: 'Úřední deska',
    query: 'úřední deska',
    typed: 'uredni deska',
    resultTitle: 'Úřední deska',
  },
];

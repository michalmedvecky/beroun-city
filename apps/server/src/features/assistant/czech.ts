/**
 * Czech text for search: lower case, light stemming, diacritics folded.
 *
 * The stemmer is the "light" Czech stemmer of Dolamic and Savoy (2009), the
 * same algorithm as Lucene's CzechStemmer: it removes case endings and
 * possessive suffixes and normalises a few consonants. It is crude, but for
 * search it joins "Berounka", "Berounce", "Berounku" and "knihovna",
 * "knihovně", "knihovnou" into one stem, which plain FTS5 cannot.
 */

/** Lower case without diacritics: "Žluťoučký" -> "zlutoucky". */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Words that carry no meaning for search (folded). */
const STOP_WORDS = new Set(
  (
    'a aby aj ale ani ano asi az bez bude budem budes by byl byla byli bylo byt ci co coz cz da' +
    ' dal do ho i jak jake jaky jaka jako je jeho jej jeji jen jeste ji jich jim jine jiz jsem' +
    ' jses jsi jsme jsou jste k kam kde kdo kdy kdyz ke ktera ktere kteri ktery ku ma mate me' +
    ' mezi mi mit mne mnou mu muj muze my na nad nam nas nasi ne nebo neni nez ni nic nim' +
    ' nove novy o od ode on ona oni ono pak po pod podle pokud pouze prave pred pres pri pro' +
    ' proc proto protoze prvni s se si sice sve svych svym svymi ta tak take takze tam te tedy' +
    ' tema ten tento teto tim timto to tohle toho tohoto tom tomto tomu tu tuto ty tyto u uz' +
    ' v ve vam vas vase vsak vy z za zda ze zde mi mam chci chtel chtela muzu muzes rict' +
    ' prosim dekuji diky ahoj medvede medved otazka kolik kdy koho komu kudy odkud jaka jaky jake' +
    ' mesto mesta meste mestem mestu'
  ).split(' '),
);

/** Words of the text, lower case, with diacritics (the stemmer needs them). */
export function words(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

function endsWith(word: string, suffixes: readonly string[]): boolean {
  return suffixes.some((suffix) => word.endsWith(suffix));
}

const CASE_3 = [
  'ech',
  'ich',
  'ích',
  'ého',
  'ěmi',
  'emi',
  'ému',
  'ěte',
  'ete',
  'ěti',
  'eti',
  'ího',
  'iho',
  'ími',
  'ímu',
  'imu',
  'ách',
  'ata',
  'aty',
  'ých',
  'ama',
  'ami',
  'ové',
  'ovi',
  'ými',
];
const CASE_2 = ['em', 'es', 'ém', 'ím', 'ům', 'at', 'ám', 'os', 'us', 'ým', 'mi', 'ou'];
const VOWELS = 'aeiouůyáéíýě';

function removeCase(word: string): string {
  const n = word.length;
  if (n > 7 && word.endsWith('atech')) return word.slice(0, -5);
  if (n > 6 && endsWith(word, ['ětem', 'etem', 'atům'])) return word.slice(0, -4);
  if (n > 5 && endsWith(word, CASE_3)) return word.slice(0, -3);
  if (n > 4 && endsWith(word, CASE_2)) return word.slice(0, -2);
  if (n > 3 && VOWELS.includes(word[n - 1] as string)) return word.slice(0, -1);
  return word;
}

function removePossessives(word: string): string {
  if (word.length > 5 && endsWith(word, ['ov', 'in', 'ův'])) return word.slice(0, -2);
  return word;
}

function normalize(word: string): string {
  const n = word.length;
  if (word.endsWith('čt')) return `${word.slice(0, -2)}ck`;
  if (word.endsWith('št')) return `${word.slice(0, -2)}sk`;
  const last = word[n - 1];
  if (last === 'c' || last === 'č') return `${word.slice(0, -1)}k`;
  if (last === 'z' || last === 'ž') return `${word.slice(0, -1)}h`;
  if (n > 1 && word[n - 2] === 'e') return `${word.slice(0, -2)}${last}`;
  if (n > 2 && word[n - 2] === 'ů') return `${word.slice(0, -2)}o${last}`;
  return word;
}

/** Light stem of one lower-case word, folded. */
export function stem(word: string): string {
  if (/^\d+$/.test(word)) return word;
  let result = removeCase(word);
  result = removePossessives(result);
  if (result.length > 0) result = normalize(result);
  return fold(result);
}

/** Stems of the meaningful words of a text, in order, with repeats. */
export function stems(text: string): string[] {
  return words(text)
    .filter((word) => !STOP_WORDS.has(fold(word)))
    .filter((word) => word.length > 1 || /\d/.test(word))
    .map(stem)
    .filter((s) => s.length > 0);
}

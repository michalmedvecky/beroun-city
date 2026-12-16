/**
 * Keeping real people's names out. Official notice board, resolutions and
 * contact pages may name private persons or officials. The demo keeps only
 * titles of documents and functional contacts.
 *
 * This is a heuristic and errs on the side of removing too much. A human still
 * has to look at the imported files before the demo (see tools/import/README.md).
 */

/** Common Czech first names, base forms; declined forms are matched by prefix. */
const FIRST_NAMES = [
  'Jan',
  'Jana',
  'Petr',
  'Pavel',
  'Martin',
  'Tomáš',
  'Jaroslav',
  'Miroslav',
  'Zdeněk',
  'Václav',
  'Michal',
  'František',
  'Jiří',
  'Josef',
  'Karel',
  'Milan',
  'Vladimír',
  'Lukáš',
  'David',
  'Ondřej',
  'Marek',
  'Radek',
  'Roman',
  'Ladislav',
  'Stanislav',
  'Antonín',
  'Jakub',
  'Filip',
  'Adam',
  'Aleš',
  'Daniel',
  'Patrik',
  'Bohumil',
  'Vojtěch',
  'Richard',
  'Luboš',
  'Libor',
  'Rostislav',
  'Oldřich',
  'Dušan',
  'Miloš',
  'Robert',
  'Štěpán',
  'Matěj',
  'Dominik',
  'Marie',
  'Eva',
  'Hana',
  'Anna',
  'Lenka',
  'Kateřina',
  'Lucie',
  'Věra',
  'Alena',
  'Jitka',
  'Petra',
  'Veronika',
  'Martina',
  'Jaroslava',
  'Ludmila',
  'Helena',
  'Zuzana',
  'Michaela',
  'Markéta',
  'Monika',
  'Eliška',
  'Tereza',
  'Barbora',
  'Jarmila',
  'Božena',
  'Renata',
  'Ivana',
  'Iva',
  'Dagmar',
  'Marcela',
  'Květoslava',
  'Irena',
  'Šárka',
  'Olga',
  'Blanka',
  'Radka',
  'Drahomíra',
  'Miroslava',
  'Libuše',
  'Milena',
  'Romana',
  'Simona',
  'Andrea',
  'Vlasta',
  'Dana',
  'Gabriela',
  'Nikola',
  'Klára',
  'Denisa',
  'Vendula',
  'Kristýna',
  'Natálie',
  'Adéla',
  'Alžběta',
  'Zdenka',
  'Emilie',
  'Růžena',
  'Štefan',
  'Igor',
  'Ivo',
  'Leoš',
  'Bedřich',
  'Emil',
  'Evžen',
  'Hynek',
  'Kamil',
  'Prokop',
  'Přemysl',
  'Jindřich',
  'Vilém',
  'Bohuslav',
  'Alois',
  'Ivan',
  'Viktor',
  'Gustav',
  'Rudolf',
  'Eduard',
  'Otakar',
  'Ctibor',
  'Čeněk',
  'Kryštof',
  'Tadeáš',
  'Albert',
  'Lubomír',
  'Miloslav',
  'Zbyněk',
  'Drahoslav',
  'Dalibor',
  'Šimon',
  'Oto',
  'Hana',
  'Kamila',
  'Lenka',
  'Bohumila',
  'Anežka',
  'Květa',
  'Berta',
  'Adolf',
  'Arnošt',
  'Vít',
  'Ota',
  'Julius',
  'Jaromír',
  'Vratislav',
  'Bronislav',
  'Zdislav',
  'Ludvík',
  'Jindra',
  'Standa',
  'Honza',
  'Pepa',
  'Jirka',
];

const TITLES =
  /\b(Ing|Mgr|Bc|JUDr|MUDr|MVDr|RNDr|PhDr|PaedDr|ThDr|doc|prof|MBA|DiS|Ph\.?D|CSc|Dr)\.?(?=[\s,]|$)/;
const SURNAME_SUFFIX = /(ová|ský|ská|cký|cká|ný|ná|ek|ák|ík|ka|ec|ar|ář|ál|ouš|sa|ta)$/i;

const STRONG_SURNAME = /(ová|ská|cká|ský|cký)$/;
/** Words before an adjective that make it a place or institution, not a surname ("Městská policie"). */
const PLACE_WORDS = new Set([
  'městská',
  'městský',
  'krajský',
  'okresní',
  'česká',
  'český',
  'státní',
  'veřejná',
  'základní',
  'střední',
  'mateřská',
  'obecní',
  'komunální',
  'středočeský',
  'středočeská',
  'knihovna',
  'škola',
  'policie',
]);
const CAPITAL = '[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ][a-záčďéěíňóřšťúůýž]+';
const TWO_WORDS = new RegExp(`(${CAPITAL})\\s+(${CAPITAL})`, 'g');

function isFirstName(word: string): boolean {
  const lower = word.toLowerCase();
  return FIRST_NAMES.some((name) => {
    const n = name.toLowerCase();
    // Declined forms (Jana, Janě, Janu, Karla, Karlovi) share the stem.
    const stem = n.length > 4 ? n.slice(0, n.length - 1) : n;
    return lower === n || (lower.startsWith(stem) && lower.length <= n.length + 3);
  });
}

/** True when the text seems to contain a person's name. */
export function looksLikePersonName(text: string): boolean {
  if (TITLES.test(text)) return true;
  if (/\b(pan|paní|paní|manžel[éů]|rodina|p\.)\s+[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]/.test(text)) return true;
  TWO_WORDS.lastIndex = 0;
  for (const match of text.matchAll(TWO_WORDS)) {
    const [, first = '', second = ''] = match;
    if (STRONG_SURNAME.test(second) && !PLACE_WORDS.has(first.toLowerCase())) return true;
    if (isFirstName(first) && SURNAME_SUFFIX.test(second)) return true;
    if (isFirstName(first) && second.length > 2) return true;
  }
  // "Novák Jan": surname first, then a first name.
  for (const match of text.matchAll(TWO_WORDS)) {
    const [, first = '', second = ''] = match;
    if (isFirstName(second) && SURNAME_SUFFIX.test(first)) return true;
  }
  return false;
}

/** Replaces name-like parts of free text; used for contact pages and the like. */
export function redactNames(text: string): { text: string; redacted: number } {
  let redacted = 0;
  let out = text.replace(
    new RegExp(`(?:${TITLES.source}\\s*)+(?:${CAPITAL}\\s*){1,3}`, 'g'),
    () => {
      redacted++;
      return '[jméno vynecháno]';
    },
  );
  out = out.replace(TWO_WORDS, (whole, first: string, second: string) => {
    if (
      (STRONG_SURNAME.test(second) && !PLACE_WORDS.has(first.toLowerCase())) ||
      (isFirstName(first) && second.length > 2) ||
      (isFirstName(second) && SURNAME_SUFFIX.test(first))
    ) {
      redacted++;
      return '[jméno vynecháno]';
    }
    return whole;
  });
  // Personal e-mail addresses (jmeno.prijmeni@...) are names too; functional ones (podatelna@) stay.
  out = out.replace(/\b[\p{L}]+\.[\p{L}]+@[\w.-]+/gu, () => {
    redacted++;
    return '[e-mail vynechán]';
  });
  return { text: out, redacted };
}

/** A safe title for documents of the notice board and for resolutions. */
export function safeDocumentTitle(
  title: string,
  fallback: string,
): { title: string; redacted: boolean } {
  const clean = title.replace(/\s+/g, ' ').trim().slice(0, 250);
  if (!clean || looksLikePersonName(clean)) return { title: fallback, redacted: true };
  return { title: clean, redacted: false };
}

/** A big emoji for a picture card without a photo, from the words of its title. */
const WORDS: readonly (readonly [RegExp, string])[] = [
  [/kino|film|promítání/i, '🎬'],
  [/koncert|hudb|kapel|sbor/i, '🎵'],
  [/divadl|zkouška|představen/i, '🎭'],
  [/výstav|galeri|keramik|majolik|obraz/i, '🖼️'],
  [/fotbal|trénink|zápas|turnaj|hřiště|sk /i, '⚽'],
  [/kvíz|přednáš|beseda/i, '🧠'],
  [/trh|jarmark|farmář/i, '🧺'],
  [/běh|závod|kol[oa]|cyklo/i, '🚴'],
  [/pohád|dět|rodin/i, '🧸'],
  [/knih|čten|čítárn/i, '📚'],
  [/výlet|turist|pochod|okruh/i, '🥾'],
  [/zahrád|sazenic|semín/i, '🌱'],
  [/svoz|odpad|úklid/i, '♻️'],
  [/zastupitel|rada|úřad|veřejné projednání/i, '🏛️'],
  [/muze|histor|jeskyn/i, '🏺'],
  [/káv|pekár|hospod|jídl|vaření|recept/i, '☕'],
  [/hasič/i, '🚒'],
];

export function emojiFor(text: string, fallback: string): string {
  return WORDS.find(([pattern]) => pattern.test(text))?.[1] ?? fallback;
}

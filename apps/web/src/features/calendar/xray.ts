import { defineXRay } from '@beroun/ui';

/* X-ray descriptions of the calendar feature (package 10). */

const OWNER = '10-spolky-a-vyzvy';

export const calendarXRay = defineXRay({
  id: 'feature.calendar',
  title: 'Kalendář',
  owner: OWNER,
  summary:
    'Jeden kalendář akcí města, muzea, spolků a kámošů z obou měst. U akce je vidět, kdo z kámošů jde.',
  records:
    'Čte akce (city.beroun.community.event) a účast (city.beroun.community.attendance). Vytváří akce, účast „jdu taky“ a fotky do alba (city.beroun.feed.post s kontextem alba).',
  signer:
    'Akci podepíše autor klíčem svého zařízení, za spolek nebo instituci její člen. Převzaté akce podepsal konektor při importu otevřených dat a mají zdroj a odkaz.',
  storage:
    'V ostrém provozu leží akce v úložišti toho, kdo ji vytvořil (člověk, spolek, instituce). V demu v jedné databázi serveru dema.',
  audience: 'Akce jsou veřejné. „Jdu taky“ uvidí jen kámoši, ostatním server řekne jen počet.',
  real: [
    'akce, účast a fotky v albu jsou skutečné podepsané záznamy, server je ověřuje',
    'viditelnost „jdu taky“ hlídá server: kámoši vidí jména, ostatní jen číslo',
    'akce z otevřených dat mají zdroj a odkaz, každá se ukazuje se svým zdrojem',
  ],
  simulated: [
    'převzaté akce města a muzea jsou v demu z ukázkových dat, dokud je nenačte skutečný import (pnpm import:data)',
    'kámoše zná server z jejich záznamů; „kdo jde“ se ale počítá jen z těch, kdo na akci klepli v demu',
  ],
});

export const listXRay = defineXRay({
  id: 'calendar.list',
  title: 'Seznam akcí',
  owner: OWNER,
  summary: 'Akce z obou měst podle času, místa, pro koho a zdroje.',
  records: 'Čte akce (city.beroun.community.event) obou instancí. Nic nevytváří.',
  signer:
    'Nic se tu nepodepisuje. Čtené akce podepsali jejich autoři, instituce a konektor otevřených dat.',
  storage: 'V ostrém provozu v úložištích autorů akcí, v demu v databázi serveru dema.',
  audience: 'Všichni, kdo prošli přístupovým kódem dema. Akce jsou veřejné.',
  real: [
    'seznam se skládá ze skutečných záznamů a z obou instancí',
    'zdroj každé akce je skutečně z jejího záznamu: otevřená data, instituce, spolek, kámoš nebo člověk',
  ],
  simulated: [
    'filtr „pro koho“ jde podle štítků, které autor akce zadal; žádný věkový ověřovač tu není',
    'v obrázkovém vzhledu má akce nahoře obrázek: vlastní fotku akce, jinak fotku místa konání z průvodce (Wikimedia Commons, autor a licence pod ní), jinak barevnou výplň s emoji; fotka místa se k akci přiřazuje podle názvu místa a není to fotka z akce',
  ],
});

export const newXRay = defineXRay({
  id: 'calendar.new',
  title: 'Vytvořit akci',
  owner: OWNER,
  summary: 'Ověřený člověk, spolek nebo instituce založí akci do kalendáře.',
  records: 'Vytváří akci (city.beroun.community.event), veřejnou, s expirací den po konání.',
  signer:
    'Klíč tohoto zařízení. Když vybereš spolek nebo instituci, podepíšeš za ni jako její člen a server ověří členství.',
  storage:
    'V ostrém provozu v tvém úložišti, nebo v úložišti spolku. V demu v databázi serveru dema.',
  audience: 'Každý v demu. Akce zmizí den po konání.',
  real: [
    'akce je skutečný podepsaný záznam; anonymní identita akci vytvořit nemůže, server ji odmítne',
  ],
  simulated: ['nic neověřuje, že se akce skutečně koná'],
});

export const detailXRay = defineXRay({
  id: 'calendar.detail',
  title: 'Akce',
  owner: OWNER,
  summary: 'Detail akce se zdrojem, „jdu taky“, souborem pro kalendář v telefonu a albem po akci.',
  records:
    'Čte akci, účast (city.beroun.community.attendance) a fotky alba. Vytváří účast „jdu taky“ a příspěvky s fotkami do alba.',
  signer:
    'Účast a fotky podepisuje ten, kdo klepl nebo fotku přidal. Server u alba ověří, že jsi na akci šel.',
  storage:
    'V ostrém provozu v tvé schránce (účast s okruhem kámošů) a v úložišti fotek. V demu v databázi serveru dema.',
  audience:
    'Účast je neveřejná: jména vidí kámoši, ostatním server řekne jen počet. Album je veřejné jako příspěvky a má expiraci jako každý příspěvek.',
  real: [
    '„jdu taky“ je skutečný záznam s okruhem kámošů v době klepnutí; kámoš ho uvidí hned, bez obnovení stránky',
    'soubor .ics se vyrobí v telefonu z dat akce',
  ],
  simulated: [
    'živá změna přijde těm, kdo byli kámoši v době klepnutí; kdo se stane kámošem později, jméno uvidí až po obnovení stránky',
    'album nehlídá obsah fotek: moderátor čte jen text příspěvků, fotky a videa ne',
    'v obrázkovém vzhledu má akce nahoře obrázek: vlastní fotku akce, jinak fotku místa konání z průvodce (Wikimedia Commons, autor a licence pod ní), jinak barevnou výplň s emoji; fotka místa se k akci přiřazuje podle názvu místa a není to fotka z akce',
  ],
});

import { defineXRay } from '@beroun/ui';

const OWNER = '07-zpravy-a-urad';

const REAL = [
  'zpráva je skutečný záznam city.beroun.message.envelope, podepsaný klíčem tvého zařízení; server podpis ověřuje',
  'server zprávu vydá jen autorovi a lidem v adresátech: třetí člověk ji ve čtení ani v živých změnách nedostane (zkoušíme dvěma okny)',
  'do cizí konverzace nikdo nenapíše: server odmítne zprávu od člověka, který v ní není',
  'zprávy opravdu mizí: po 30 dnech (v demu jde lhůta zkrátit proměnnou MESSAGES_EXPIRY_SECONDS) je server nevydá a později je smaže',
  'anonymní identita psát nemůže, server to hlídá podle stupně',
];

const SIMULATED = [
  'zprávy NEJSOU šifrované: server vidí jejich obsah a v databázi leží čitelné. Šifrování přes MLS jsme zkoušeli, ale do dema ho nedáváme (viz poznámky balíku 07)',
  'server také vidí, kdo si s kým píše (adresáti jsou u záznamu zapsaní); měnící se schránky, které by to skrývaly, jsou jen v návrhu, v demu nejsou',
  'karta v konverzaci (nabídka, platba, místo) je jen text ve zprávě; platba se nikam neodešle a QR si karta nekreslí',
  'Medvěd: odpovídá jen v konverzaci, kam ho někdo viditelně pozval, a jen na zprávu „Medvěde, …“; bez klíče OpenAI jen připravenými odpověďmi (balík 12)',
];

export const messagesXRay = defineXRay({
  id: 'feature.messages',
  title: 'Soukromé zprávy',
  owner: OWNER,
  summary:
    'Soukromá domluva mezi dvěma lidmi nebo ve skupině. Zprávy zmizí po 30 dnech a rozhraní to říká předem.',
  records:
    'Každá zpráva je záznam city.beroun.message.envelope: konverzace, způsob zápisu (v demu „plain“, tedy nešifrováno) a text. Text je malý JSON, který umí nést i kartu (nabídka, platba, místo).',
  signer:
    'Klíč zařízení toho, kdo píše (Ed25519 ve WebCrypto). Když úředník odpovídá z pracoviště, píše za instituci a zpráva nese i její číslo.',
  storage:
    'V ostrém provozu by šifrovaná zpráva ležela jen jako nečitelný balík a doručovací služba by neznala ani obsah, ani (u měnících se schránek) kdo komu píše. V demu leží čitelně v databázi serveru dema a mizí po 30 dnech.',
  audience:
    'Autor a adresáti zprávy. U zprávy pro úřad všichni členové instituce, kteří jsou v ní právě teď.',
  real: REAL,
  simulated: SIMULATED,
});

export const listXRay = defineXRay({
  id: 'messages.list',
  title: 'Zprávy: moje konverzace',
  owner: OWNER,
  summary:
    'Seznam konverzací, které vidíš. Další otevřeš z profilu kámoše, z nabídky nebo od spolku.',
  records:
    'Čteš záznamy city.beroun.message.envelope, které jsi napsal ty nebo jsou pro tebe. Seznam konverzací se z nich skládá v telefonu.',
  signer: 'Čtení podepisuje klíč tvého zařízení, aby server poznal, komu zprávy vydat.',
  storage:
    'V ostrém provozu by se z doručovací služby stahovaly šifrované balíky a skládaly až v telefonu. V demu je server vydává čitelné.',
  audience: 'Jen ty. Cizí zprávy server nevydá.',
  real: REAL,
  simulated: SIMULATED,
});

export const newXRay = defineXRay({
  id: 'messages.new',
  title: 'Zprávy: nová konverzace',
  owner: OWNER,
  summary: 'Vybereš kámoše. Jeden znamená konverzaci dvou, víc znamená skupinu.',
  records:
    'Nic nevzniká, dokud nenapíšeš první zprávu. Kámoše bereš ze záznamů city.beroun.actor.friendship.',
  signer: 'Zatím nic nepodepisuješ.',
  storage: 'Seznam kámošů leží v úložišti instance, ne v telefonu. V demu v databázi serveru dema.',
  audience: 'Seznam kámošů vidíš jen ty.',
  real: [
    'kámoši jsou skutečné záznamy a konverzace dvou má stejné číslo pro oba, takže se zprávy sejdou',
  ],
  simulated: [
    'skupinu si zakládáš sám a nikdo její složení nepotvrzuje; přidat člena později v demu nejde',
    ...SIMULATED.slice(0, 2),
  ],
});

export const threadXRay = defineXRay({
  id: 'messages.thread',
  title: 'Zprávy: konverzace',
  owner: OWNER,
  summary:
    'Zprávy jedné konverzace, psaní a místo pro Medvěda. Nahoře vidíš, že zprávy nejsou šifrované a kdy zmizí.',
  records:
    'Píšeš záznamy city.beroun.message.envelope s viditelností „neveřejné“ a adresáty konverzace. Karta nabídky, platby nebo místa je jeden takový záznam.',
  signer: 'Klíč tvého zařízení.',
  storage:
    'V ostrém provozu šifrovaný balík (MLS) u doručovací služby. V demu čitelný záznam v databázi serveru dema; po 30 dnech zmizí ze čtení a později se smaže.',
  audience: 'Ty a lidé, kterým píšeš. Nikdo třetí, ani radní z jiného okna.',
  real: REAL,
  simulated: SIMULATED,
});

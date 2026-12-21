import { defineXRay } from '@beroun/ui';

/*
 * X-ray descriptions of the shell itself (package 01). Features describe themselves
 * next to their code and register through the feature registry.
 */

const shellReal = [
  'přepínání ploch, vzhledu, instance a role, uložené jen v tomto prohlížeči',
  'vrstevnice Berouna nahoře jsou skutečné: po 5 m z leteckého laserového skenování ČÚZK (DMR 5G, CC BY 4.0), ve skutečném měřítku; barvy se řídí hodinami dema (ráno, den, podvečer, noc), obrázkový vzhled je vždy noc',
  'přístup na kód: server kód ověří a bez něj nevydá nic kromě vstupní stránky',
];

export const entryXRay = defineXRay({
  id: 'shell.entry',
  title: 'Vstup do dema',
  owner: '01-zaklad',
  summary: 'Vstupní stránka uzavřeného dema. Bez kódu z pozvánky se dál nedostaneš.',
  records:
    'Nevzniká žádný záznam. Server po správném kódu uloží do prohlížeče cookie, která říká jen „tohle zařízení zná kód“.',
  signer:
    'Nikdo nic nepodepisuje. Cookie je odvozená z kódu pomocí HMAC, aby v ní nebyl kód samotný.',
  storage:
    'V ostrém provozu by žádný kód nebyl: platforma je otevřená každému a identitu si nese klíč zařízení.',
  audience: 'Kód znají jen pozvaní. Vyhledávače mají zákaz indexování.',
  real: [
    'ověření kódu na serveru, cookie jen pro server (http-only)',
    'zákaz indexování v hlavičkách, v robots.txt a v meta značce',
    'po deseti špatných kódech z jedné adresy server na deset minut přestane odpovídat',
  ],
  simulated: [
    'jeden společný kód pro všechny pozvané, žádné osobní účty',
    'při platné výstraze na hladinu Berounky se údolí do 220 m obarví jako voda: je to jen upozornění, ne model povodně ani skutečná záplavová čára',
  ],
});

export const appSurfaceXRay = defineXRay({
  id: 'surface.app',
  title: 'Aplikace',
  owner: '01-zaklad',
  summary: 'Rozcestí aplikace: všechny funkce z registru funkcí na jednom místě.',
  records:
    'Rozcestí samo žádný záznam nevytváří. Nahoře skládá ranní přehled „Dnes v Berouně“ z veřejných záznamů (jak, to říká rentgen funkce Dnes v Berouně) a nad vším ukazuje krizová upozornění. Každá funkce má vlastní rentgen.',
  signer: 'Nikdo. Záznamy podepisují klíče zařízení: tvůj, nebo postavy z přepínače rolí.',
  storage: 'Seznam funkcí je součástí aplikace, neleží v úložišti.',
  audience: 'Kdo aplikaci otevře. Zamčené funkce čekají na vyšší stupeň ověření.',
  real: [...shellReal, 'registr funkcí a spodní navigace, která se z něj skládá'],
  simulated: [
    'role v přepínači jsou skutečné identity s vlastními klíči, ale stupeň a členství si berou na požádání bez jakéhokoli ověření (viz rentgen funkce Já a ověření)',
    'ověření bankou, státem a úřadem je naoko, stupeň si vybíráš sám',
    'Králův Dvůr je druhá instance na stejném serveru dema; v ostrém provozu by běžela samostatně u jiného provozovatele',
  ],
});

export const guideSurfaceXRay = defineXRay({
  id: 'surface.guide',
  title: 'Průvodce okresem',
  owner: '11-pruvodce',
  summary:
    'Turistický průvodce celým okresem Beroun: 45 míst, hotové výlety pro sedm skupin návštěvníků, mapa, spojení, uložení a sdílení. Bez účtu a bez registrace.',
  records:
    'Nevzniká žádný záznam a podpis. Místa, výlety a texty jsou součástí aplikace (soubory places.json a trips.json), čte se jen kalendář akcí (city.beroun.community.event), výzvy s odznaky (city.beroun.community.challenge) a jízdní řády z otevřených dat PID, když je balík 04 načetl.',
  signer:
    'Nikdo nic nepodepisuje. Čtené akce a výzvy podepsali jejich autoři. Texty průvodce jsou vlastní, napsané pro demo, ne převzaté z cizích webů.',
  storage:
    'Uložená místa, uložené výlety, zvolená skupina a jazyk jsou jen v tomhle zařízení (localStorage), ne na serveru. V ostrém provozu by místa ležela jako veřejné záznamy (city.beroun.geo.place) v úložišti instancí v okrese.',
  audience:
    'Všichni, průvodce je veřejný a nikdy nechce registraci. Dema se týká jen přístupový kód celého dema.',
  real: [
    'všech 45 míst s poznámkou o zdroji; souřadnice z Wikimedia Commons, kde je Commons uvádí',
    'fotky z Wikimedia Commons jen s volnou licencí, u každé autor, licence a odkaz na soubor (hlídá je skript pnpm check:guide)',
    'spojení veřejnou dopravou z jízdních řádů PID, pokud je balík 04 načetl; jinak odkaz na vyhledání spojení',
    'akce v okolí z kalendáře a odznaky z výzev balíku 10',
    'uložení do zařízení a sdílení odkazem; uložený výlet jde otevřít bez signálu',
    'mapa v MapLibre s podkladem OpenStreetMap, když ho server zná (MAP_TILE_URL); bez něj piny na prázdném pozadí',
  ],
  simulated: [
    'otevírací doby a ceny tu nejsou, jen odkaz na provozovatele; obsazenost a aktuální stav míst průvodce nezná',
    'délka výletu je odhad ze vzdušné čáry, doba je odhad autora; čárkovaná čára na mapě není trasa',
    'u míst bez ověřené polohy z Commons je poloha přibližná a je to u nich napsané',
    'Zeptej se Medvěda otevře asistenta v aplikaci; bez klíče OpenAI odpovídá jen připravenými odpověďmi',
    'němčina je připravená jen v přepínači, texty zatím nejsou',
    'odkaz ke sdílení otevře jen toho, kdo zná přístupový kód dema',
  ],
});

export const displaySurfaceXRay = defineXRay({
  id: 'surface.display',
  title: 'Displej',
  owner: '14-displej-a-prezentace',
  summary:
    'Plocha na plátno a do výkladu. Ve výkladu se sama střídá (dnešní akce, odjezdy, otázka týdne, upozornění), při prezentaci ukazuje QR kód do dema a živé dění z místnosti. Scény přepíná přednášející, krizové upozornění přebije všechno.',
  records:
    'Displej nic nevytváří. Čte veřejné záznamy (akce, závady, upozornění, hlasování) a seznam událostí ze serveru (/api/presentation/display/events), který server skládá jen z veřejných částí záznamů: přezdívka, název, místo. Ze soukromé zprávy pozná jen to, že vznikla. Hlas ukazuje jen jako počet vydaných lístků.',
  signer:
    'Nikdo. Displej záznamy jen čte. Události podepsali jejich autoři v telefonech, upozornění město.',
  storage:
    'V ostrém provozu by displej četl veřejný proud změn instance, stejně jako kterýkoli jiný klient. Nic si neukládá.',
  audience:
    'Kdokoli před plátnem nebo výkladem. Proto jen veřejné věci: přezdívky ano, obsah soukromých zpráv, jména adresátů a neveřejné záznamy nikdy.',
  real: [
    'živé události z telefonů v místnosti, do dvou vteřin (displej se ptá serveru každou vteřinu a kousek)',
    'soukromá zpráva se na displej dostane jen jako „někdo poslal zprávu“: obsah ani jména server do seznamu událostí vůbec nedá',
    'počet telefonů uvnitř: zařízení s otevřeným demem za poslední dvě minuty (náhodné číslo prohlížeče, ne identita)',
    'QR kód vede do dema; s přístupovým kódem jen tehdy, když je displej otevřený v prohlížeči přednášejícího',
    'mapa závad a krizové upozornění přes celou plochu z veřejných záznamů',
  ],
  simulated: [
    'v demu se displej na události ptá serveru každou vteřinu, v ostrém provozu by poslouchal veřejný proud změn',
    'kamera výlohy, dotyková obrazovka a vzdálená správa displejů tu nejsou',
  ],
});

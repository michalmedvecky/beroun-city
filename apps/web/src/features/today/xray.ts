import { defineXRay } from '@beroun/ui';

export const todayXRay = defineXRay({
  id: 'feature.today',
  title: 'Dnes v Berouně',
  owner: '08-kazdy-den',
  summary:
    'Ranní přehled na 30 vteřin: svoz odpadu a uzavírky na tvojí ulici, vlaky a autobusy, akce dne, otázka týdne a novinky od kámošů. V pátek navíc „Co o víkendu“, v neděli „Týden v Berouně“.',
  records:
    'Čte záznamy city.beroun.community.event (akce a svoz), city.beroun.city.alert (uzavírky a upozornění), city.beroun.vote.poll (otázka týdne), city.beroun.feed.post a kámošství (novinky od kámošů) a tvoje neveřejné lístky a platby z peněženky. Jízdní řády a adresy čte jako otevřená data ze serveru. Nic tu nevzniká, jen se čte a třídí podle tvojí ulice.',
  signer:
    'Čtené záznamy podepsali jejich autoři: lidé ze seznamu, role města u upozornění, agent konektor u převzatých akcí. Neveřejné záznamy z peněženky čte server jen tobě, tvoje čtení podepisuje klíč tohoto zařízení.',
  storage:
    'Moje ulice a přepínač dne jsou jen v tomhle zařízení (localStorage), ne na serveru a ne v záznamu. Záznamy v ostrém provozu leží v úložišti instance města, jízdní řády a adresy jsou otevřená data státu a PID.',
  audience:
    'Přehled se skládá v telefonu jen pro tebe. Ulici nikdo nevidí. Záznamy, ze kterých se skládá, jsou veřejné (kromě tvých z peněženky).',
  real: [
    'výběr podle ulice proběhne v telefonu, server se o ulici nedozví',
    'jízdní řády a adresy jsou otevřená data (PID, RÚIAN), u každého bloku je zdroj; zpoždění se ukáže jen když ho server z živých dat zná',
    'akce, otázka týdne, kámoši a upozornění jsou skutečné záznamy a přibývají živě',
    'v pátek se sama ukáže karta „Co o víkendu“, v neděli „Týden v Berouně“',
  ],
  simulated: [
    'svoz odpadu je smyšlený rozpis ze seedu, otevřená data o svozu neexistují',
    'uzavírky a odstávky jsou vymyšlené upozornění; strojová data o uzavírkách město neposkytuje',
    'lidé, akce a otázka týdne pocházejí z ukázkových dat s vymyšlenými obyvateli',
    'přepínač „Den v demu“ jen vynutí pátek nebo neděli, v ostrém provozu by o kartě rozhodlo datum',
    'seznam ulic je ukázkový, dokud se nenačte registr adres',
  ],
});

export const alertsXRay = defineXRay({
  id: 'feature.alerts',
  title: 'Krizová upozornění',
  owner: '08-kazdy-den',
  summary:
    'Upozornění města v informaci, pozoru a nebezpečí. Ukáže se nahoře nad vším, platí do konce platnosti a pošle se i do telefonu, když to povolíš.',
  records:
    'Vydání vytvoří záznam city.beroun.city.alert (úroveň, název, text, oblast) s expirací. Přihláška k upozorněním v telefonu není záznam, je to přihláška prohlížeče (adresa push služby a klíče) uložená na serveru.',
  signer:
    'Upozornění podepisuje klíč zařízení člena úřadu nebo odboru za instituci (actingFor). Server odmítne upozornění od kohokoli jiného, tedy od člověka bez instituce, od člena spolku i od podniku.',
  storage:
    'V ostrém provozu veřejný záznam instance města, upozornění se neukládá do archivu a mizí s expirací. V demu v databázi serveru dema. Přihlášky k push upozorněním leží v souboru ve složce dat serveru.',
  audience:
    'Všichni v téže instanci, bez obnovení stránky. Přihláška k push upozorněním je neveřejná a vidí ji jen server.',
  real: [
    'upozornění je podepsaný záznam, vydat ho smí jen člen úřadu nebo odboru a ostatním se objeví do pár vteřin bez obnovení',
    'po konci platnosti upozornění samo zmizí',
    'web push je standardní Web Push s klíči VAPID; bez klíčů v prostředí serveru se ukazují jen upozornění v aplikaci',
  ],
  simulated: [
    'úřednici hraje postava z přepínače rolí, žádný skutečný úředník v demu není',
    'doručení do skutečného telefonu v tomhle demu nikdo nevyzkoušel; na iPhonu push funguje jen u aplikace přidané na plochu',
    'ranní přehled v telefonu je jedno obecné upozornění denně, podrobnosti podle ulice se skládají až v aplikaci',
    'odběr je vázaný na prohlížeč, ne na identitu: server neví, čí telefon to je',
  ],
});

export const welcomeXRay = defineXRay({
  id: 'feature.welcome',
  title: 'Vítej v Berouně',
  owner: '08-kazdy-den',
  summary:
    'Krátká řada kroků pro nově přistěhované: ověř se, nastav ulici, najdi lékaře a školu, přidej se ke spolku, pozdrav sousedy. Každý krok vede do funkce, která to umí.',
  records:
    'Nic nevytváří a nic nečte ze serveru. Jen zjišťuje, jestli máš ověřený stupeň a vybranou ulici, a pamatuje si, které kroky jsi odškrtl.',
  signer: 'Nikdo nepodepisuje, žádný záznam nevzniká.',
  storage: 'Odškrtnuté kroky a ulice jsou jen v tomhle zařízení (localStorage).',
  audience: 'Jen ty, nic se nikam neposílá.',
  real: [
    'kroky odkazují do skutečných funkcí dema a stav ověření a ulice se čte z tvojí identity a zařízení',
  ],
  simulated: [
    'co ještě neexistuje (lékaři a školy), odkazuje na rozcestí aplikace',
    'odškrtávání ručně je jen pro tebe, nikdo ho nekontroluje',
  ],
});

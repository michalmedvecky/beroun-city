import { defineXRay } from '@beroun/ui';

/*
 * X-ray descriptions of the neighbours' market (package 06). Every screen has
 * its own, because every step creates or shows a different record.
 */

const OWNER = '06-sousede';

const PAYMENT_NAOKO =
  'platby: QR kód platby je jen běžný český „QR platba“ na ukázkový účet, platforma na peníze nesahá a nic neověřuje, majitel „Platba přišla“ potvrzuje sám';
const POSITION_REAL =
  'vzdálenost počítá tvůj telefon z tvé polohy; poloha se nikam neposílá, server dostane jen dotaz na všechny nabídky instancí';
const WHERE_READ =
  'V ostrém provozu leží nabídky ve schránce autora v úložištích platformy a jejich otisk v seznamu instance. V demu v jedné databázi serveru dema a otisk v minutovém seznamu.';
const PRIVATE_SEEN =
  'V demu jsou neveřejné záznamy (rezervace, povolenky, průběh nabíjení, výměny) uložené jako neveřejné, ne šifrované: server je vidí a čte je jen autor a ten, komu jsou určené.';

export const marketXRay = defineXRay({
  id: 'feature.market',
  title: 'Sousedé',
  owner: OWNER,
  summary:
    'Nabídky a poptávky mezi sousedy: půjčím, daruju, prodám, hledám, spolujízda, parkování a nabíjení. Podniky mají vlastní záložku.',
  records:
    'Čte nabídky (city.beroun.market.offer) obou instancí. Vytváří nabídky, rezervace (reservation), povolenky (permit), průběh nabíjení (usage), potvrzení výměn (exchange) a nahlášení (marketReport).',
  signer:
    'Klíč tvého zařízení (nebo postavy z přepínače rolí). Povolenku a průběh nabíjení podepisuje majitel nabídky.',
  storage: WHERE_READ,
  audience:
    'Nabídky jsou veřejné. Rezervace, povolenky, průběh nabíjení a výměny vidí jen autor a druhá strana. Veřejný je jen počet výměn.',
  real: [
    'nabídky, rezervace, povolenky, výměny a průběh nabíjení jsou skutečné podepsané záznamy, server je kontroluje podle pravidel',
    POSITION_REAL,
    'pravidla na serveru: bazar jen pro lidi, děti do 15 let jen se schválením rodiče, návštěvník jen na parkování a nabíjení',
  ],
  simulated: [PAYMENT_NAOKO, 'nabíječka je virtuální obrazovka', 'slevy podniků', PRIVATE_SEEN],
});

export const listXRay = defineXRay({
  id: 'market.list',
  title: 'Sousedé: seznam a mapa',
  owner: OWNER,
  summary:
    'Nabídky obou instancí řazené podle vzdálenosti od tebe, s filtrem podle druhu. U každé je vidět instance.',
  records:
    'Čte veřejné nabídky (city.beroun.market.offer) a smazání autorem (retraction). Počty výměn u autorů čte z veřejného počítadla serveru (GET /api/market/stats).',
  signer: 'Každou nabídku podepsal klíč zařízení jejího autora. Tady se nic nepodepisuje, jen čte.',
  storage: WHERE_READ,
  audience:
    'Každý v demu vidí všechny veřejné nabídky. Filtr „jen kámoši“ je jen výběr v aplikaci, ne soukromí: technicky si nabídku může přečíst kdokoli.',
  real: [
    POSITION_REAL,
    'veřejně je jen čtverec asi 300 × 300 m, server jiné místo odmítne',
    'odběry („dej vědět, když někdo poblíž nabídne…“) se vyhodnocují v telefonu, server neví, co kdo shání',
    'nabídka z Králova Dvora se v Berouně zařadí podle vzdálenosti s označením instance',
  ],
  simulated: [
    'podklad mapy chybí: místo mapy je plán čtverců bez ulic (podklad z OpenStreetMap by potřeboval cizí server)',
    'poloha může být vybraná ze seznamu místo GPS, protože v sále není signál',
    'fotky u smyšlených nabídek jsou ilustrační pohledy na Beroun a okolí z Wikimedia Commons, s nabídkou věcně nesouvisí; nabídka bez fotky má v obrázkovém vzhledu barevnou výplň s ikonou druhu',
  ],
});

export const newXRay = defineXRay({
  id: 'market.new',
  title: 'Sousedé: nová nabídka',
  owner: OWNER,
  summary: 'Vytvoření nabídky: co, fotky, podmínky, kdy, kde a komu ukážeš přesné místo.',
  records:
    'Vytvoří nabídku (city.beroun.market.offer) s hrubým čtvercem 300 × 300 m, volbou sdílení přesného místa a expirací 30 dní. Fotky se nahrají zvlášť a v záznamu je jejich otisk.',
  signer: 'Klíč tvého zařízení. Server podpis ověří a odmítne nabídku od anonymní identity.',
  storage: WHERE_READ,
  audience:
    'Nabídku vidí všichni. Přesné místo jen tehdy, když zvolíš „vidí všichni“. Jinak zůstává v tvém telefonu a posíláš ho kartou do konverzace.',
  real: [
    'nabídka je skutečný podepsaný záznam, který server kontroluje (hrubá poloha, pravidla, limit 20 denně)',
    'hrubé místo vzniká v telefonu ze tvé polohy, přesná poloha se do záznamu nedostane, pokud ji nezveřejníš všem',
    'pravidla sdílené nabíječky (kdy, kdo, cena) jsou součástí nabídky a server je vynucuje u rezervací',
  ],
  simulated: [
    'sdílení přesného místa jen kámošům je naoko: nic se nešifruje, místo posíláš sám jako kartu do konverzace',
    'zmenšení fotek je v telefonu, server hlídá jen typ a velikost',
  ],
});

export const detailXRay = defineXRay({
  id: 'market.detail',
  title: 'Sousedé: nabídka',
  owner: OWNER,
  summary:
    'Detail nabídky: kdo nabízí a jak dlouho je na platformě, napsat, rezervovat, potvrdit, že výměna proběhla, nahlásit.',
  records:
    'Čte nabídku, rezervace, povolenky, průběh nabíjení a potvrzení výměn k ní. Vytváří rezervaci (reservation), povolenku (permit), potvrzení výměny (exchange, s „díky“), zaplacení (usage) a nahlášení (marketReport).',
  signer:
    'Klíč tvého zařízení. Povolenku podepisuje majitel nabídky, rezervaci a „proběhlo“ ten, kdo reaguje.',
  storage: WHERE_READ,
  audience: `Neveřejné záznamy (rezervace, povolenky, výměny, nahlášení) vidí jen autor a druhá strana. Veřejný je jen počet výměn a „díky“. ${PRIVATE_SEEN}`,
  real: [
    'stupeň, doba na platformě a počet výměn druhé strany jsou z dat serveru',
    'výměna se počítá, až když ji potvrdí oba; počítadlo i „díky“ roste doopravdy, bez hvězdiček a recenzí',
    'server odmítne rezervaci mimo pravidla majitele, obsazený termín, další rezervaci před zaplacením a reakci dítěte do 15 let bez souhlasu rodiče',
  ],
  simulated: [
    'tlačítko „Napsat“ otevře soukromou konverzaci, která v demu NENÍ šifrovaná; karta QR platby jen nese text pro QR, nic se neplatí',
    PAYMENT_NAOKO,
    'rezervaci sdílené nabíječky potvrzuje telefon majitele podle pravidel, jen dokud je aplikace otevřená',
    'nahlášení vidíš jen ty, pohled moderátora na hlášení v demu zatím není',
  ],
});

export const mineXRay = defineXRay({
  id: 'market.mine',
  title: 'Sousedé: moje',
  owner: OWNER,
  summary: 'Moje nabídky, co čeká na mě (rezervace, platby), moje povolenky a účet pro QR platbu.',
  records:
    'Čte moje nabídky, rezervace u nich, moje povolenky a průběh nabíjení. Nic nového tu nevzniká.',
  signer:
    'Všechny čtené záznamy podepsali jejich autoři; já se prokazuji krátkým podepsaným kódem klíče.',
  storage: WHERE_READ,
  audience: PRIVATE_SEEN,
  real: ['seznam vychází ze skutečných záznamů a mění se živě'],
  simulated: [
    'číslo účtu pro QR platbu si pamatuje jen tento prohlížeč; předvyplněný je ukázkový účet',
    PAYMENT_NAOKO,
  ],
});

export const subscriptionsXRay = defineXRay({
  id: 'market.subscriptions',
  title: 'Sousedé: odběry',
  owner: OWNER,
  summary: '„Dej vědět, když někdo poblíž nabídne přívěs.“ Hlídá to tvůj telefon.',
  records: 'Nevzniká žádný záznam. Odběry jsou jen v paměti prohlížeče, žádný server o nich neví.',
  signer: 'Nikdo nic nepodepisuje.',
  storage:
    'V ostrém provozu by odběry ležely jen v zařízení. Stejně je to v demu: v úložišti prohlížeče.',
  audience: 'Nikdo kromě tebe. Server nevidí, co shání kdo.',
  real: ['odběr se vyhodnocuje v telefonu nad nabídkami, které už jsou stažené'],
  simulated: [
    'nehlídá, když je aplikace zavřená; ostré oznámení do telefonu by potřebovalo službu třetí strany, a tu demo záměrně nemá',
  ],
});

export const codeXRay = defineXRay({
  id: 'market.scan',
  title: 'Sousedé: kód na stání',
  owner: OWNER,
  summary:
    'Sken kódu z cedulky na parkovacím místě otevře nabídku majitele. Podvržený kód se odmítne.',
  records: 'Čte podepsaný kód (market-parking) a nabídky autora. Nic nového tu nevzniká.',
  signer:
    'Kód podepsal klíč zařízení majitele. Aplikace ověří podpis, čas a to, že klíč patří k identitě v kódu.',
  storage:
    'Kód leží jen na cedulce, v demu je QR s odkazem do aplikace. Nabídka leží jako každá jiná.',
  audience: 'Kód vidí každý, kdo prochází kolem, a to je záměr. Nabídka je veřejná.',
  real: [
    'ověření podpisu, času a vazby klíče na identitu v kódu; podvržený nebo cizí kód neprojde a aplikace řekne proč',
  ],
  simulated: [
    'kamera se dá vyzkoušet jen v prohlížeči s přístupem ke kameře, jinak se kód vkládá jako text',
    'platba za stání i odtah jsou věcí těch dvou, platforma v tom nic nedělá',
  ],
});

export const chargerXRay = defineXRay({
  id: 'market.charger',
  title: 'Sousedé: virtuální nabíječka',
  owner: OWNER,
  summary:
    'Obrazovka, která hraje sdílenou nabíječku: ověří povolenku z telefonu řidiče, „pustí proud“, po odpojení ohlásí spotřebu a ukáže QR platbu.',
  records:
    'Čte povolenku (permit) a průběh nabíjení (usage). Vytváří průběh nabíjení: začalo, skončilo (spotřeba, částka, QR platba), zaplaceno.',
  signer:
    'Klíč zařízení majitele nabíječky: virtuální nabíječka běží pod jeho identitou. Skutečná nabíječka by měla vlastní klíč spárovaný s majitelem.',
  storage: WHERE_READ,
  audience: `Řidič a majitel. ${PRIVATE_SEEN}`,
  real: [
    'ověření povolenky: podpis kódu klíčem držitele, podpis povolenky klíčem majitele, správná nabíječka, správný držitel, čas platnosti a jednorázovost',
    'server totéž znovu zkontroluje při zápisu průběhu nabíjení a částku přepočítá ze spotřeby a ceny',
    'dokud majitel nepotvrdí platbu, server odmítne další rezervaci téhož řidiče',
  ],
  simulated: [
    'žádný hardware: proud neteče, spotřeba je vymyšlená a běží zrychleně',
    'nabíječka podepisuje klíčem majitele, ne vlastním',
    PAYMENT_NAOKO,
  ],
});

export const businessXRay = defineXRay({
  id: 'market.business',
  title: 'Sousedé: podniky',
  owner: OWNER,
  summary:
    'Záložka podniků: nabídky na kartu pod skutečným názvem, karta v mobilu s kódem a ověření karty.',
  records:
    'Čte nabídky podniků (city.beroun.market.offer s údajem „za instituci“). Vytváří nabídku za podnik. Karta je podepsaný kód, ne záznam.',
  signer:
    'Nabídku podepíše člen podniku klíčem svého zařízení za instituci. Kód karty podepíše klíč tvého zařízení.',
  storage: WHERE_READ,
  audience: 'Nabídky podniků jsou veřejné. Kód karty ukazuješ jen ty tomu, koho chceš.',
  real: [
    'server přijme za podnik jen nabídku od člena podniku a odmítne ji v bazaru mezi lidmi',
    'kód karty je podepsaný a každých 90 sekund se obnoví, podvržený kód se odmítne',
  ],
  simulated: [
    'slevy: žádný podnik je doopravdy nehonoruje',
    'podniky jsou smyšlené a označené jako ukázkové',
  ],
});

export const conversationXRay = defineXRay({
  id: 'market.conversation',
  title: 'Sousedé: zpráva k nabídce (zástupka)',
  owner: OWNER,
  summary:
    'Zástupka za konverzaci balíku Zprávy a úřad: ukáže, s kým si píšeš, a karty vložené do konverzace.',
  records:
    'Nevzniká žádný záznam. Karty (QR platba, přesné místo) zůstávají v úložišti tohoto prohlížeče. Stupeň, dobu na platformě a počet výměn čte ze serveru.',
  signer: 'Nikdo nic nepodepisuje.',
  storage:
    'V ostrém provozu by karta byla šifrovaná zpráva mezi zařízeními obou stran. Tady není nic odeslané.',
  audience: 'Nikdo kromě tebe. Druhá strana kartu v demu nedostane.',
  real: ['stupeň, doba na platformě a počet výměn druhé strany jsou skutečné údaje ze serveru'],
  simulated: [
    'konverzace: nic se neodesílá ani nešifruje, napojení dodá balík Zprávy a úřad',
    'QR platba a přesné místo se druhé straně nedoručí',
  ],
});

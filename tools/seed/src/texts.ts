/**
 * Czech texts of the fictional world. Short, human, informal ("tykání").
 * Everything here is made up; real places appear only as street and landmark names.
 */

export interface PostText {
  text: string;
  tags: string[];
}

export const POSTS: readonly PostText[] = [
  {
    text: 'Dneska ráno nad Berounkou mlha jak z pohádky. Kdo vstal dřív, viděl i volavku.',
    tags: ['řeka', 'ráno'],
  },
  {
    text: 'Našel někdo na Husově náměstí modrou dětskou rukavici? Dcera ji hledá už třetí den.',
    tags: ['ztráty a nálezy'],
  },
  {
    text: 'Pochvala pekárně: dneska měli koláče ještě teplé v šest ráno. Berounské ráno funguje.',
    tags: ['jídlo'],
  },
  {
    text: 'Kdo by chtěl společné běhání v úterý v šest večer od nádraží? Tempo pohodové, nikdo nezůstane vzadu.',
    tags: ['sport'],
  },
  {
    text: 'Z Městské hory je dneska vidět hodně daleko. Doporučuju vyrazit před západem slunce.',
    tags: ['výhled'],
  },
  {
    text: 'Tip na odpoledne: kachny u řeky se nejvíc těší na ovesné vločky, ne na rohlík.',
    tags: ['příroda'],
  },
  {
    text: 'Dneska jsem poprvé jel do Prahy vlakem místo autem. Žádné hledání parkování, aspoň jsem si přečetl půl knížky.',
    tags: ['vlak'],
  },
  {
    text: 'Nevíte, kdo opravuje kola někde blízko centra? Zadní přehazovačka mi to vzdala.',
    tags: ['kolo', 'dotaz'],
  },
  {
    text: 'V knihovně mají nové deskovky. Zkoušeli jsme to s dětmi a skončilo to remízou, ale nikdo se nehádal.',
    tags: ['knihovna', 'děti'],
  },
  {
    text: 'Večer je u Plzeňské brány krásně. Kdo si chce udělat pěknou fotku města, tohle je ten čas.',
    tags: ['foto', 'centrum'],
  },
  {
    text: 'Připomínka sousedům: popelnice se letos zase stěhují blíž k domu, tak ať nikdo nehledá.',
    tags: ['sousedé'],
  },
  {
    text: 'Hledám parťáka na sobotní procházku po okolí. Něco kolem deseti kilometrů, s přestávkou na polévku.',
    tags: ['výlet', 'parťák'],
  },
  {
    text: 'Děkuju neznámé paní, co mi v pátek pomohla zvednout kočárek do vlaku. Berounsko je hodné.',
    tags: ['díky'],
  },
  {
    text: 'Máme doma přebytek jablek ze zahrádky. Rozdávám zdarma, stačí napsat. Jsou trochu škrábaná, ale sladká.',
    tags: ['sousedé', 'jídlo'],
  },
  {
    text: 'Zkouším jezdit do práce podél řeky. Je to o pět minut delší, ale o hodně příjemnější.',
    tags: ['kolo'],
  },
  {
    text: 'Někdo nechal na lavičce u Wagnerova náměstí knihu. Vzal jsem ji do knihovny, ať se vrátí k majiteli.',
    tags: ['ztráty a nálezy', 'knihovna'],
  },
  {
    text: 'První sníh a děti se nedají zastavit. Kopec za školou je pořád plný.',
    tags: ['zima', 'děti'],
  },
  {
    text: 'Dnes ráno potkávám na lávce stejného pána s pejskem jako každý den. Už si říkáme dobré ráno jako staří známí.',
    tags: ['sousedé'],
  },
  {
    text: 'Chtěl bych poděkovat lidem z oddílu, kteří o víkendu uklízeli břeh. Je to znát.',
    tags: ['úklid', 'spolky'],
  },
  {
    text: 'Zkoušel někdo novou kavárnu u náměstí? Slyšel jsem, že mají výbornou domácí limonádu.',
    tags: ['jídlo', 'dotaz'],
  },
  {
    text: 'Fotky z procházky po hradbách. Člověk bydlí ve městě a pořád objevuje další zákoutí.',
    tags: ['foto', 'historie'],
  },
  {
    text: 'V neděli bude na zahrádkách výměna sazenic a semínek. Kdo má přebytek, přijďte, kdo nemá, taky.',
    tags: ['zahrada', 'akce'],
  },
  {
    text: 'Přemýšlím, jestli by šlo zařídit víc stojanů na kola u nádraží. Ráno jsou všechny plné.',
    tags: ['kolo', 'nápad'],
  },
  {
    text: 'Miluju vůni z pekárny cestou do školy. Děti tvrdí, že se kvůli ní nikdy nezpozdí.',
    tags: ['jídlo', 'děti'],
  },
  {
    text: 'Dnes jsme s oddílem došli až na vyhlídku nad městem. Nahoře foukalo, dole bylo teplo. Doporučuju.',
    tags: ['výlet', 'spolky'],
  },
  {
    text: 'Kdo ví, jestli je v neděli otevřená knihovna? Nechci se tam vypravit zbytečně.',
    tags: ['dotaz', 'knihovna'],
  },
  {
    text: 'Malý nápad: na nábřeží by se hodila pítka. V létě je tam vedro a dětem se špatně vysvětluje, že musí vydržet.',
    tags: ['nápad', 'řeka'],
  },
  {
    text: 'Dneska úplně zadarmo: hodinka u řeky s knížkou. Nejlepší investice týdne.',
    tags: ['ráno', 'řeka'],
  },
  {
    text: 'Hledám někoho, kdo by se podělil o zkušenost s kompostérem na zahradě. Co dělat, aby nesmrděl?',
    tags: ['zahrada', 'dotaz'],
  },
  {
    text: 'Děkuju za tip s vlakem do Karlštejna. Hrad byl krásný a zpátky jsme přijeli akorát na večeři.',
    tags: ['výlet', 'vlak'],
  },
  {
    text: 'Večer se zase rozsvítila lampa u lávky. Díky tomu, kdo to nahlásil.',
    tags: ['závady', 'díky'],
  },
  {
    text: 'Zkouším fotit každý den stejný kus Berounky. Po měsíci je z toho zajímavé album.',
    tags: ['foto', 'řeka'],
  },
  {
    text: 'Máme doma starší koloběžku, kterou děti přerostly. Hledám pro ni nový domov.',
    tags: ['sousedé', 'děti'],
  },
  {
    text: 'Dnes skvěle zahrála přípravka. Prohráli, ale smáli se celou cestu domů. To je to hlavní.',
    tags: ['sport', 'děti'],
  },
  {
    text: 'Ráno v tramvaji... tedy ve vlaku... přemýšlím, že bych se naučil hrát na ukulele. Někdo zkušený poradí?',
    tags: ['hudba', 'dotaz'],
  },
  {
    text: 'Zima je tady a nejlepší na ní je horký čaj z termosky na lavičce u řeky.',
    tags: ['zima'],
  },
  {
    text: 'Měli jsme návštěvu z Prahy. Ukázal jsem jí město pěšky a překvapilo mě, kolik věcí jsem sám neznal.',
    tags: ['centrum', 'historie'],
  },
  {
    text: 'Když jedu kolem večer, svítí na Plzeňce okna kina. Nic nesrovná dobrou komedii po práci.',
    tags: ['kultura'],
  },
];

/** A text a person may write as a "newcomer". */
export const WELCOME_POSTS: readonly PostText[] = [
  {
    text: 'Jsem v Berouně nový. Kde tu nejlíp zapadnout mezi lidi? Zkusím spolek, ale nevím který.',
    tags: ['vítej v Berouně', 'dotaz'],
  },
  {
    text: 'Tip pro nové: začni nedělní procházkou s turistickým oddílem. Zná se tam půlka města a rádi poradí.',
    tags: ['vítej v Berouně', 'spolky'],
  },
  {
    text: 'Přestěhovali jsme se před měsícem. Největší překvapení: stačí pět minut pěšky a jsi u řeky.',
    tags: ['vítej v Berouně'],
  },
];

export const STORIES: readonly {
  text: string;
  background: 'accent' | 'river' | 'forest' | 'sun';
}[] = [
  { text: 'Dneska u Berounky', background: 'river' },
  { text: 'Ranní káva na náměstí', background: 'sun' },
  { text: 'Trénink začíná!', background: 'accent' },
  { text: 'Les voní po dešti', background: 'forest' },
  { text: 'Čerstvé koláče, dokud jsou', background: 'sun' },
  { text: 'Vlak, co jede domů', background: 'accent' },
  { text: 'Večerní běh kolem řeky', background: 'river' },
  { text: 'Zkouška divadla, dneska bez textu', background: 'accent' },
  { text: 'Houbaření: pokus číslo tři', background: 'forest' },
  { text: 'Nová kniha z knihovny', background: 'sun' },
  { text: 'Sobotní trh se blíží', background: 'accent' },
  { text: 'Hradby za soumraku', background: 'river' },
];

export interface OfferText {
  kind: 'lend' | 'give' | 'sell' | 'want' | 'ride' | 'parking' | 'charging';
  title: string;
  text: string;
  price?: string;
  conditions?: string;
}

export const OFFERS: readonly OfferText[] = [
  {
    kind: 'lend',
    title: 'Půjčím vrtačku se sadou vrtáků',
    text: 'Dobrá aku vrtačka, nabíječka je v kufříku.',
    conditions: 'Vrátit do týdne, nabitou.',
  },
  {
    kind: 'lend',
    title: 'Půjčím žebřík 3 m',
    text: 'Hliníkový, skládací. Hodí se na hrozny, okna i žárovky.',
    conditions: 'Vyzvednutí osobně, vrátit čistý.',
  },
  {
    kind: 'lend',
    title: 'Půjčím stan pro čtyři',
    text: 'Stan do dvou vrstev, dvě karimatky k tomu.',
    conditions: 'Na víkend zdarma, delší doba po dohodě.',
  },
  {
    kind: 'lend',
    title: 'Půjčím sekačku na trávu',
    text: 'Elektrická, s košem. Prodlužovačku si přines.',
    conditions: 'Vrátit čistou.',
  },
  {
    kind: 'lend',
    title: 'Půjčím vozík za kolo',
    text: 'Dětský vozík, vejdou se dvě děti. Helma k dispozici.',
    conditions: 'Domluva týden dopředu.',
  },
  {
    kind: 'lend',
    title: 'Půjčím vysoušeč zdi na jaře',
    text: 'Domácí odvlhčovač, hodí se po záplavách i po mytí sklepa.',
    conditions: 'Po domluvě.',
  },
  {
    kind: 'give',
    title: 'Daruju dětské kolo 20 palců',
    text: 'Modré, funkční, jen nová brzdová páčka by nebyla na škodu.',
    conditions: 'Vyzvednout osobně.',
  },
  {
    kind: 'give',
    title: 'Daruju knížky o zahradě',
    text: 'Asi dvacet knih o pěstování zeleniny a bylin.',
    conditions: 'Odnést všechny najednou, nebo domluva.',
  },
  {
    kind: 'give',
    title: 'Daruju přebytečné sazenice rajčat',
    text: 'Různé odrůdy, vypěstované z vlastních semínek.',
    conditions: 'Vyzvednout do pátku.',
  },
  {
    kind: 'give',
    title: 'Daruju dětské oblečení do vel. 98',
    text: 'Čisté, kluk i holka, dvě krabice.',
    conditions: 'Vyzvednutí osobně.',
  },
  {
    kind: 'give',
    title: 'Daruju staré LP desky',
    text: 'Pár desek, některé škrábou. Hodí se spíš na dekoraci.',
    conditions: 'Vyzvednout osobně.',
  },
  {
    kind: 'sell',
    title: 'Prodám dětskou postýlku',
    text: 'Dřevěná, s matrací, minimálně používaná.',
    price: '800 Kč',
  },
  {
    kind: 'sell',
    title: 'Prodám zimní pneumatiky 15 palců',
    text: 'Sada čtyř, dezén kolem pěti milimetrů.',
    price: '2 500 Kč',
  },
  {
    kind: 'sell',
    title: 'Prodám psací stůl',
    text: 'Dřevěný, 120 cm, drobné stopy po používání.',
    price: '600 Kč',
  },
  {
    kind: 'sell',
    title: 'Prodám horské kolo',
    text: 'Rám M, nově seřízené, nové plášťě.',
    price: '4 200 Kč',
  },
  {
    kind: 'sell',
    title: 'Prodám med od včelaře',
    text: 'Květový, sklenice 0,5 l, domácí.',
    price: '140 Kč',
  },
  {
    kind: 'want',
    title: 'Hledám starší koloběžku pro syna',
    text: 'Stačí funkční, na škole ji stejně někdo ukradne.',
    conditions: 'Do pěti set korun.',
  },
  {
    kind: 'want',
    title: 'Hledám někoho na seřízení přehazovačky',
    text: 'Zadní, 8 rychlostí. Sám to neumím.',
    conditions: 'Rád zaplatím.',
  },
  {
    kind: 'want',
    title: 'Sháním dřevěné palety',
    text: 'Na výrobu zahradního nábytku, nejlépe zadarmo.',
    conditions: 'Odvezu sám.',
  },
  {
    kind: 'want',
    title: 'Hledám hlídání odpoledne',
    text: 'Dvakrát týdně na dvě hodiny, dcera ve druhé třídě.',
    conditions: 'Podle dohody.',
  },
  {
    kind: 'want',
    title: 'Hledám lekce angličtiny pro seniora',
    text: 'Konverzace pro začátečníka, jednou týdně.',
    conditions: 'Můžu zaplatit.',
  },
  {
    kind: 'ride',
    title: 'Spolujízda Beroun → Praha Smíchov ráno',
    text: 'Jezdím každý pracovní den v 6:45, dvě místa volná.',
    conditions: 'Benzín půl na půl.',
  },
  {
    kind: 'ride',
    title: 'Spolujízda z Prahy do Berouna večer',
    text: 'Vyjíždím v 17:30 od Anděla, jedno místo.',
    conditions: 'Podle domluvy.',
  },
  {
    kind: 'ride',
    title: 'Odvezu na nádraží ve čtvrtek ráno',
    text: 'Jedu kolem, rád vezmu i zavazadlo.',
    conditions: 'Zdarma.',
  },
  {
    kind: 'parking',
    title: 'Parkovací stání na Wagnerově náměstí',
    text: 'Soukromé stání ve dvoře, ve dne volné, vjezd z boku.',
    conditions: 'Podle dohody, platba majiteli.',
  },
  {
    kind: 'parking',
    title: 'Stání u nádraží přes den',
    text: 'Pro dojíždějící, přes den volné.',
    conditions: 'Platba po dohodě.',
  },
  {
    kind: 'parking',
    title: 'Garáž pro motorku na zimu',
    text: 'Suchá garáž, přístup po domluvě.',
    conditions: 'Měsíční nájem po dohodě.',
  },
  {
    kind: 'charging',
    title: 'Nabíječka 11 kW na dvorku',
    text: 'Wallbox, kabel typ 2. Zaplatíš podle odběru.',
    conditions: 'Domluva předem, nepřerušovat cizí nabíjení.',
  },
  {
    kind: 'charging',
    title: 'Kamarádské nabíjení pro kámoše',
    text: 'Pro známé: zásuvka na dvorku, pomalejší, ale zadarmo.',
    conditions: 'Napiš den předem.',
  },
  {
    kind: 'charging',
    title: 'Nabíječka u bytovky, večer volná',
    text: 'Nabíječka společenství, pro hosty s dohodou.',
    conditions: 'Po domluvě s předsedou domu.',
  },
];

export const BUSINESS_OFFERS: readonly {
  org: string;
  title: string;
  text: string;
  price: string;
}[] = [
  {
    org: 'pekarna',
    title: 'Sobotní koláče dva za cenu jednoho',
    text: 'Sobotní ráno od sedmi, jen dokud je na pultě.',
    price: '2 za 1',
  },
  {
    org: 'pekarna',
    title: 'Chleba na tři dny',
    text: 'Kváskový, krájený, vydrží.',
    price: '65 Kč',
  },
  {
    org: 'kavarna',
    title: 'Káva a zákusek za zvýhodněnou cenu',
    text: 'Každé úterý odpoledne, platí s ukázkou aplikace.',
    price: '99 Kč',
  },
  {
    org: 'kavarna',
    title: 'Deskové hry zdarma v neděli',
    text: 'Od čtrnácti hodin, hry půjčujeme k objednávce.',
    price: 'zdarma',
  },
  {
    org: 'cyklo',
    title: 'Jarní servis kola se slevou',
    text: 'Seřízení brzd a řazení, čištění a promazání.',
    price: '490 Kč',
  },
  {
    org: 'cyklo',
    title: 'Půjčení kola na celý den',
    text: 'Trekové kolo s helmou a zámkem.',
    price: '250 Kč',
  },
  {
    org: 'kvetinarstvi',
    title: 'Kytice dne',
    text: 'Sezónní kytice z toho, co je zrovna nejhezčí.',
    price: '199 Kč',
  },
  {
    org: 'pizzerie',
    title: 'Pizza pro dva ve všední dny',
    text: 'Dvě pizzy k jednomu pití zdarma, jen s aplikací.',
    price: 'od 249 Kč',
  },
  {
    org: 'hospoda-kd',
    title: 'Páteční guláš',
    text: 'Guláš s knedlíkem od pěti odpoledne.',
    price: '129 Kč',
  },
];

export interface EventText {
  org: string;
  title: string;
  text: string;
  place: string;
  /** Days from today, hour, duration in hours. */
  day: number;
  hour: number;
  hours: number;
  audience?: string[];
}

export const EVENTS: readonly EventText[] = [
  {
    org: 'knihovna',
    title: 'Kvíz pro dospělé: Berounsko',
    text: 'Týmový kvíz o městě a okolí. Přijď se spolužáky nebo kolegy, vítěz dostane knížku.',
    place: 'Městská knihovna, U Kasáren',
    day: 0,
    hour: 18,
    hours: 2,
  },
  {
    org: 'knihovna',
    title: 'Čtení pro nejmenší',
    text: 'Půlhodina pohádek a písniček pro děti od tří let s rodiči.',
    place: 'Městská knihovna, U Kasáren',
    day: 1,
    hour: 16,
    hours: 1,
    audience: ['děti'],
  },
  {
    org: 'knihovna',
    title: 'Dílna: opravujeme knihy',
    text: 'Ukážeme, jak spravit trhlinu, vazbu i vytržený list.',
    place: 'Městská knihovna, tř. Míru',
    day: 6,
    hour: 17,
    hours: 2,
  },
  {
    org: 'mkc',
    title: 'Promítání v kině: komedie večera',
    text: 'Večerní promítání, vstupenky na místě nebo předem.',
    place: 'Městské kino',
    day: 1,
    hour: 19,
    hours: 2,
  },
  {
    org: 'mkc',
    title: 'Koncert v klubu',
    text: 'Místní kapely v klubové scéně, vstup volný.',
    place: 'KD Plzeňka',
    day: 3,
    hour: 20,
    hours: 3,
  },
  {
    org: 'mkc',
    title: 'Výstava fotografií z okolí',
    text: 'Vernisáž výstavy fotek z procházek po okolí města.',
    place: 'Galerie Holandský dům',
    day: 8,
    hour: 17,
    hours: 2,
  },
  {
    org: 'muzeum',
    title: 'Komentovaná prohlídka geologie',
    text: 'Krátká prohlídka s lektorkou. Hodí se pro rodiny s dětmi.',
    place: 'Muzeum Českého krasu, Husovo náměstí',
    day: 2,
    hour: 14,
    hours: 1,
    audience: ['rodiny'],
  },
  {
    org: 'muzeum',
    title: 'Dílna pro děti: vykopávky',
    text: 'Děti si vyzkouší, jak se hledají zkameněliny.',
    place: 'Muzeum Českého krasu, Husovo náměstí',
    day: 9,
    hour: 10,
    hours: 2,
    audience: ['děti'],
  },
  {
    org: 'sk-pokusny',
    title: 'Trénink přípravky',
    text: 'Nábor nových dětí od šesti let. Stačí sportovní oblečení.',
    place: 'Hřiště SK Pokusný',
    day: 0,
    hour: 16,
    hours: 1,
    audience: ['děti'],
  },
  {
    org: 'sk-pokusny',
    title: 'Přátelské utkání mladších žáků',
    text: 'Přijď fandit, vstup zdarma.',
    place: 'Hřiště SK Pokusný',
    day: 5,
    hour: 10,
    hours: 2,
  },
  {
    org: 'divadlo-zkouska',
    title: 'Otevřená zkouška pro nové herce',
    text: 'Zkouška, na které můžeš zkusit, jestli ti divadlo sedne. Zkušenosti nejsou potřeba.',
    place: 'Zkušebna, Holandská',
    day: 2,
    hour: 19,
    hours: 2,
  },
  {
    org: 'divadlo-zkouska',
    title: 'Představení: Smyšlená komedie',
    text: 'Amatérské představení o městě, kde se nic neděje. Spíš naopak.',
    place: 'KD Plzeňka',
    day: 12,
    hour: 19,
    hours: 2,
  },
  {
    org: 'turisticky-oddil',
    title: 'Nedělní procházka k vyhlídce',
    text: 'Odchod od nádraží, asi deset kilometrů, pomalejším tempem.',
    place: 'Nádraží Beroun',
    day: 4,
    hour: 9,
    hours: 5,
  },
  {
    org: 'turisticky-oddil',
    title: 'Zimní výlet s ohništěm',
    text: 'Špekáčky s sebou, oheň zajistíme.',
    place: 'Sraz u Plzeňské brány',
    day: 11,
    hour: 10,
    hours: 5,
  },
  {
    org: 'odbor-skolstvi-kultury-sportu',
    title: 'Sousedský bleší trh',
    text: 'Přines, co doma nepoužíváš, najdi, co nutně potřebuješ.',
    place: 'Husovo náměstí',
    day: 7,
    hour: 9,
    hours: 5,
  },
  {
    org: 'odbor-skolstvi-kultury-sportu',
    title: 'Beseda s radními: rozpočet pro mladé',
    text: 'Povídání o nápadech, které můžeš zrealizovat. Přijď s nápadem.',
    place: 'Městský úřad, zasedací místnost',
    day: 10,
    hour: 17,
    hours: 2,
  },
  {
    org: 'odbor-zivotniho-prostredi',
    title: 'Úklid břehu Berounky',
    text: 'Společný úklid, rukavice a pytle zajistíme. Dobrovolníkům patří kredit v Berounských hodinách.',
    place: 'Nábřeží u lávky',
    day: 13,
    hour: 9,
    hours: 3,
  },
  {
    org: 'pekarna',
    title: 'Ochutnávka nových koláčů',
    text: 'Nové druhy koláčů za půlku, od sedmi do desíti.',
    place: 'Pekárna U Smyšleného Rohlíku',
    day: 3,
    hour: 7,
    hours: 3,
  },
  {
    org: 'kavarna',
    title: 'Večer deskových her',
    text: 'Každou středu, hry máme, chybí jen hráči.',
    place: 'Kavárna Nanečisto',
    day: 1,
    hour: 18,
    hours: 4,
  },
  {
    org: 'cyklo',
    title: 'Dílna: seřiď si kolo sám',
    text: 'Půlhodinová ukázka, jak seřídit brzdy a řazení.',
    place: 'Cyklo Ukázka',
    day: 6,
    hour: 15,
    hours: 2,
  },
  {
    org: 'zahradkari-kd',
    title: 'Výměna sazenic a semínek',
    text: 'Přines přebytky, odnes, co ti chybí.',
    place: 'Králův Dvůr, náves',
    day: 5,
    hour: 14,
    hours: 3,
  },
  {
    org: 'zahradkari-kd',
    title: 'Přednáška: kompost bez zápachu',
    text: 'Krátká přednáška a diskuse.',
    place: 'Králův Dvůr, klubovna',
    day: 12,
    hour: 18,
    hours: 2,
  },
  {
    org: 'mu-kralovy-dvur',
    title: 'Setkání s vedením městečka',
    text: 'Otevřená debata o tom, co potřebuješ ve městě změnit.',
    place: 'Městský úřad Králův Dvůr',
    day: 9,
    hour: 17,
    hours: 2,
  },
  {
    org: 'hospoda-kd',
    title: 'Páteční hudba',
    text: 'Hraje místní kapela. Vstup volný.',
    place: 'Hospoda U Zástupného Nádraží',
    day: 4,
    hour: 20,
    hours: 3,
  },
];

export const WASTE_STREETS: readonly (readonly string[])[] = [
  ['Husovo náměstí', 'Plzeňská', 'Jungmannova'],
  ['Wagnerovo náměstí', 'Bezručova', 'Zahořanská'],
  ['Na Parkáně', 'U Kasáren', 'Obchodní'],
  ['Holandská', 'Karly Machové', 'Česká'],
];

export const DEFECTS: readonly {
  kind: 'road' | 'light' | 'waste' | 'greenery' | 'playground' | 'vandalism' | 'other';
  text: string;
}[] = [
  {
    kind: 'light',
    text: 'Nesvítí lampa u lávky. Večer je tam úplná tma, hlavně pro děti ze školy.',
  },
  {
    kind: 'road',
    text: 'Díra v silnici u přechodu, auta do ní naskakují. Chtělo by to zalepit než přijdou mrazy.',
  },
  {
    kind: 'waste',
    text: 'Přeplněný koš na tříděný odpad. Okolo se válí plasty a vítr je roznáší po ulici.',
  },
  { kind: 'greenery', text: 'Větev nad chodníkem visí nízko a hrozí, že spadne. Prosím o prořez.' },
  {
    kind: 'playground',
    text: 'Na hřišti je rozbitá houpačka, řetěz je skoro přetržený. Děti ji pořád používají.',
  },
  {
    kind: 'vandalism',
    text: 'Někdo posprejoval novou zastávku. Hodilo by se to omýt, než to zaschne.',
  },
  {
    kind: 'road',
    text: 'Propadlý kus chodníku před domem. Bez hole je tu to nebezpečné pro seniory.',
  },
  {
    kind: 'light',
    text: 'Blikající světlo na přechodu u nádraží, ráno nejde poznat, jestli svítí zelená.',
  },
  { kind: 'other', text: 'Chybí cedule s názvem ulice. Návštěvníci tu bloudí a ptají se nás.' },
  { kind: 'waste', text: 'Divoká skládka za lávkou, někdo tam vyvezl starý nábytek.' },
  { kind: 'greenery', text: 'Zaplevelený záhon u hradeb. Chtělo by to přesadit něco nenáročného.' },
  {
    kind: 'road',
    text: 'Špatně vyspravená silnice po výkopech, na kole se tam nedá jet bez nárazu.',
  },
  { kind: 'playground', text: 'Pískoviště je plné listí a psích exkrementů. Prosím o vyčištění.' },
  {
    kind: 'other',
    text: 'Lavička u řeky má zlomenou opěrku. Na sezení je to nepříjemné, hlavně pro starší.',
  },
  { kind: 'light', text: 'V podchodu nesvítí polovina světel. Cestou ze školy se tam děti bojí.' },
];

export const DEFECT_ANSWERS: readonly { status: 'accepted' | 'resolved'; text: string }[] = [
  {
    status: 'accepted',
    text: 'Děkujeme za nahlášení. Převzali jsme to a zařadili do plánu oprav na tento týden.',
  },
  { status: 'accepted', text: 'Závadu jsme předali správci. Až bude hotovo, napíšeme sem.' },
  { status: 'resolved', text: 'Hotovo, opraveno. Děkujeme, že jsi nás upozornil.' },
  { status: 'resolved', text: 'Závada je odstraněná. Pokud se vrátí, napiš nám.' },
  {
    status: 'accepted',
    text: 'Prohlédli jsme místo, oprava se musí objednat. Termín zatím nemáme, ozveme se.',
  },
];

export const QUESTIONS: readonly {
  org: string;
  title: string;
  text: string;
  topic: string;
  answer?: string;
}[] = [
  {
    org: 'odbor-dopravy',
    title: 'Kdy se bude opravovat chodník v Jungmannově ulici?',
    text: 'Chodník je rozbitý už léta. Můžete říct, jestli je oprava v plánu a kdy?',
    topic: 'doprava',
    answer:
      'Oprava chodníku je v plánu na příští stavební sezónu. Přesný termín upřesníme po výběru dodavatele a zveřejníme ho zde.',
  },
  {
    org: 'odbor-dopravy',
    title: 'Půjde zřídit víc míst pro kola u nádraží?',
    text: 'Ráno jsou stojany plné. Počítá se s rozšířením?',
    topic: 'doprava',
    answer:
      'Rozšíření stojanů u nádraží chceme zařadit do příštího rozpočtu. Přivítáme tvůj tip, kam přesně by se hodily.',
  },
  {
    org: 'odbor-zivotniho-prostredi',
    title: 'Jak mám v domě nakládat s bioodpadem?',
    text: 'Bydlím v bytovce a bioodpad neumím kam dát. Existuje společná nádoba?',
    topic: 'odpady',
    answer:
      'Hnědé nádoby na bioodpad lze objednat pro bytové domy. Stačí podat žádost přes odbor, pošleme ti postup.',
  },
  {
    org: 'odbor-zivotniho-prostredi',
    title: 'Proč se na břehu neseká tráva?',
    text: 'Letos je tráva na nábřeží po kolena. Je to záměr?',
    topic: 'zeleň',
    answer:
      'Je to částečně záměr: ponecháváme pruhy pro hmyz. Hlavní cesty ale sekáme častěji a upravíme to.',
  },
  {
    org: 'odbor-spravy-majetku',
    title: 'Mohli bychom dostat víc laviček na Husově náměstí?',
    text: 'Starší lidé si nemají kde sednout cestou z nákupu.',
    topic: 'majetek',
    answer:
      'Děkujeme za tip. O počtu laviček teď probíhá hlasování v Otázce týdne a výsledek zohledníme.',
  },
  {
    org: 'odbor-skolstvi-kultury-sportu',
    title: 'Jak se mám přihlásit na dotaci pro spolek?',
    text: 'Zakládáme malý spolek pro děti. Jaké dokumenty potřebujeme?',
    topic: 'dotace',
    answer:
      'Dotační výzvy jsou zveřejněné v kalendáři. Formulář najdeš na webu města, rádi s ním poradíme osobně.',
  },
  {
    org: 'odbor-socialni',
    title: 'Kam se obrátit, když potřebuji pomoc s péčí o rodiče?',
    text: 'Maminka už zůstane doma sama jen s obtížemi. Nevím, kde začít.',
    topic: 'sociální věci',
  },
  {
    org: 'odbor-stavebni',
    title: 'Potřebuju povolení na pergolu u domu?',
    text: 'Chci postavit dřevěnou pergolu čtyři krát tři metry. Je potřeba ohlášení?',
    topic: 'stavby',
  },
  {
    org: 'odbor-dopravy',
    title: 'Kde se dá nově parkovat na dlouhodobé stání?',
    text: 'Dojíždím do Prahy a hledám stání poblíž nádraží na celý den.',
    topic: 'parkování',
  },
];

export const POLLS = {
  weekly: {
    title: 'Otázka týdne: víc laviček na náměstí',
    question: 'Má mít Husovo náměstí víc laviček?',
    options: [
      ['yes', 'Ano, aspoň šest nových'],
      ['no', 'Ne, stačí jak to je'],
      ['move', 'Spíš je přestěhovat do stínu'],
    ],
  },
  weeklyClosed: {
    title: 'Otázka týdne: kam s trhem',
    question: 'Kam by mohl přijít sobotní trh?',
    options: [
      ['square', 'Na Husovo náměstí'],
      ['river', 'K řece na nábřeží'],
      ['station', 'Před nádraží'],
    ],
  },
  weeklyOlder: {
    title: 'Otázka týdne: prodloužit provoz knihovny',
    question: 'Měla by mít knihovna jeden večer v týdnu otevřeno déle?',
    options: [
      ['yes', 'Ano'],
      ['no', 'Ne'],
    ],
  },
  budget: {
    title: 'Participativní rozpočet: vyber, co město postaví',
    question: 'Které projekty mají dostat peníze v příštím roce?',
    options: [
      ['bench', 'Nové lavičky a stíny na náměstí', 180_000],
      ['bike', 'Další stojany na kola u nádraží', 120_000],
      ['water', 'Pítka u řeky', 90_000],
      ['light', 'Lepší osvětlení lávky', 150_000],
      ['play', 'Nové prvky na dětském hřišti', 220_000],
      ['green', 'Záhony pro včely a motýly', 60_000],
    ],
  },
  youth: {
    title: 'Mládežnický rozpočet: tvoje místo',
    question: 'Co si mladí lidé ve městě přejí nejvíc?',
    options: [
      ['skate', 'Skatepark u řeky', 300_000],
      ['wifi', 'Wi-Fi a zásuvky u nádraží', 80_000],
      ['basket', 'Basketbalový koš a hřiště', 120_000],
      ['chill', 'Odpočinková zóna s houpacími sítěmi', 70_000],
    ],
  },
  kd: {
    title: 'Otázka týdne v Králově Dvoře: nové koše',
    question: 'Máme dát na nádraží víc košů na odpad?',
    options: [
      ['yes', 'Ano'],
      ['no', 'Ne'],
    ],
  },
} as const;

export const PROPOSALS: readonly { title: string; text: string }[] = [
  {
    title: 'Pítko na Městské hoře',
    text: 'V létě tam chybí voda. Navrhuju malé pítko u rozcestí, které by sloužilo turistům i běžcům.',
  },
  {
    title: 'Lepší spojení s Královým Dvorem po večerech',
    text: 'Poslední autobus jede brzy. Navrhuju prodloužit večerní spoje alespoň o jeden.',
  },
  {
    title: 'Skříňka na výměnu knih u nádraží',
    text: 'Malá skříňka, kam si lidé nechají knihu a vezmou jinou. Vedla by se po vzoru zahraničních měst.',
  },
  {
    title: 'Bezpečný přechod u školy',
    text: 'Děti přecházejí v ranní špičce. Navrhuju semafor nebo aspoň zvýraznění přechodu a osvětlení.',
  },
  {
    title: 'Společná zahrada pro sousedy',
    text: 'Pozemek, kde by si lidé z okolí mohli pěstovat zeleninu. Správu by měl na starosti spolek.',
  },
];

export const CHALLENGES = [
  {
    org: 'odbor-skolstvi-kultury-sportu',
    title: 'Berounské vyhlídky',
    text: 'Najdi pět vyhlídek nad městem a potvrď každou kódem na místě. Odznak dostaneš za každou vyhlídku zvlášť.',
    badges: [
      ['hora', 'Městská hora'],
      ['brana', 'Plzeňská brána'],
      ['reka', 'Nábřeží'],
      ['hradby', 'Hradby'],
      ['nadrazi', 'Most u nádraží'],
    ],
  },
  {
    org: 'odbor-zivotniho-prostredi',
    title: 'Berounské hodiny: čistý břeh',
    text: 'Dobrovolnictví za kredit. Pomoz s úklidem břehu a dostaneš hodiny, které můžeš vyměnit třeba za vstup na bazén.',
    badges: [
      ['uklid1', 'První úklid'],
      ['uklid5', 'Pět úklidů'],
    ],
  },
  {
    org: 'knihovna',
    title: 'Čtenářská výzva: pět knih za zimu',
    text: 'Přečti pět knih a nech si je potvrdit v knihovně. Za každou knihu dostaneš razítko, za všechny odznak.',
    badges: [
      ['kniha1', 'První kniha'],
      ['kniha5', 'Pět knih'],
    ],
  },
  {
    org: 'mu-beroun',
    title: 'Vítej v Berouně: první týden',
    text: 'Zkus za týden pět míst, které by měl každý nový obyvatel znát: knihovnu, vlak, řeku, kavárnu a úřad.',
    badges: [
      ['vitej1', 'Knihovna'],
      ['vitej2', 'Nádraží'],
      ['vitej3', 'Řeka'],
    ],
  },
] as const;

export const CLUB_DESCRIPTIONS: Record<
  string,
  { text: string; recruiting: boolean; roles: string[] }
> = {
  'sk-pokusny': {
    text: 'Fotbal pro děti od šesti let a jejich rodiče. Tréninky přípravky ve všední dny odpoledne, o víkendech zápasy.',
    recruiting: true,
    roles: ['trenér', 'hospodář', 'vedoucí oddílu'],
  },
  'divadlo-zkouska': {
    text: 'Amatérské divadlo pro každého. Zkoušíme dvakrát týdně, hrajeme čtyřikrát do roka. Hledáme herce, tvůrce kostýmů i ty, co postaví kulisy.',
    recruiting: true,
    roles: ['herec', 'režisér', 'kostýmní výtvarník', 'technik'],
  },
  'turisticky-oddil': {
    text: 'Nedělní výlety po okolí s možností zastavení u dobré polévky. Každý měsíc nová trasa.',
    recruiting: false,
    roles: ['vedoucí', 'kronikář'],
  },
  'zahradkari-kd': {
    text: 'Zahrádkáři z Králova Dvora si vyměňují semínka, sazenice a zkušenosti. Setkání první neděli v měsíci.',
    recruiting: true,
    roles: ['předseda', 'pokladník'],
  },
};

export const CHAT_LINES: readonly string[] = [
  'Ahoj, je ta vrtačka ještě volná?',
  'Je, můžeš si pro ni přijít odpoledne.',
  'Super, přijdu kolem páté. Díky!',
  'Klidně. Přines kabel, nabíječka je v kufříku.',
  'Pošli mi prosím polohu, ať nechodím okolo.',
  'Jasně, napíšu ti číslo vchodu.',
  'Dneska nemůžu, zítra ráno by to šlo?',
  'Šlo, od osmi jsem doma.',
  'Díky moc, vrátím ti to v pátek.',
  'V pohodě. Přeju hezký večer.',
  'Máš ještě ty sazenice?',
  'Mám, tři druhy. Který chceš?',
  'Vezmu rajčata, jestli něco zbyde.',
  'Zbylo, nechám ti je u dveří.',
];

export const CASE_TOPICS: readonly { org: string; topic: string; first: string; reply: string }[] =
  [
    {
      org: 'odbor-stavebni',
      topic: 'Stavební povolení na pergolu',
      first: 'Dobrý den, chci postavit pergolu u domu. Jaké papíry potřebuju?',
      reply:
        'Dobrý den, pro malé stavby stačí ohlášení. Pošlete nám prosím situační nákres a popis, ozveme se do týdne.',
    },
    {
      org: 'odbor-dopravy',
      topic: 'Povolení pro rezidentní parkování',
      first: 'Bydlím v centru a hledám, jak získat rezidentní stání. Kde to zařídím?',
      reply:
        'Dobrý den, stačí doložit trvalý pobyt a technický průkaz. Přijďte osobně, nebo pošlete foto dokladů tady.',
    },
    {
      org: 'odbor-socialni',
      topic: 'Příspěvek na péči pro maminku',
      first: 'Maminka potřebuje pomoc s péčí. Můžeme se domluvit na schůzce?',
      reply:
        'Dobrý den, ráda se s vámi sejdu. Navrhuji čtvrtek ve dvě odpoledne, vezměte s sebou lékařskou zprávu.',
    },
    {
      org: 'odbor-zivotniho-prostredi',
      topic: 'Kácení stromu na zahradě',
      first: 'Potřebuju pokácet starou jabloň, která hrozí pádem. Je potřeba povolení?',
      reply:
        'Dobrý den, u ovocných stromů na vlastním pozemku povolení většinou není potřeba. Pro jistotu zkontrolujeme obvod kmene, pošlete fotografii.',
    },
    {
      org: 'odbor-skolstvi-kultury-sportu',
      topic: 'Pronájem sálu pro oslavu',
      first: 'Chtěli bychom si pronajmout malý sál na oslavu pro třicet lidí. Je to možné?',
      reply:
        'Dobrý den, sály vedle knihovny jsou volné v neděli. Napište prosím přesné datum a my vám ho zarezervujeme.',
    },
  ];

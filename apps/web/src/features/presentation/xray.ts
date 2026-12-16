import { defineXRay } from '@beroun/ui';

const OWNER = '14-displej-a-prezentace';

export const trustXRay = defineXRay({
  id: 'feature.trust',
  title: 'Kdo to drží',
  owner: OWNER,
  summary:
    'Kdo drží klíč města, kdo platformu provozuje a do kdy, kdo jsou svědci a kde leží kopie. Přednášející může provozovateli odebrat pověření: zápisy se zastaví, čtení běží dál, nové pověření je obnoví.',
  records:
    'Čte pověření (city.beroun.trust.delegation) provozovatele a agentů, uznání instancí (city.beroun.trust.recognition) a podepsané seznamy (city.beroun.trust.checkpoint). Odebrání je záznam „smazání autorem“ (city.beroun.record.retraction) na pověření, obnovení nové pověření.',
  signer:
    'Pověření i jeho odvolání podepisuje klíč města (instance). Klíč provozovatele je jmenovaný v pověření.',
  storage:
    'Pověření a odvolání jsou veřejné záznamy instance. V ostrém provozu by odvolání leželo na několika místech, která aplikace zná předem (docs/04-duvera-a-sprava.md).',
  audience: 'Všichni: kdo komu věří, má být vidět.',
  real: [
    'pověření provozovatele je skutečný záznam podepsaný klíčem města, s datem konce',
    'odebrání je podepsané odvolání; server pak skutečně odmítne každý zápis do té instance (odpoví 503) a čtení nechá běžet',
    'nové pověření podepsané klíčem města zápisy zase pustí',
    'svědci jsou ze skutečných záznamů uznání s rozsahem „svědek“',
  ],
  simulated: [
    'držitelé klíče a jejich tokeny: v demu je klíč města jeden klíč v proměnné prostředí serveru',
    'svědci nic nespolupodepisují a kopie neexistují, jsou jen vypsané',
    'provozovatel je tentýž server, který zápisy odmítá; v ostrém provozu by odvolání vynutili klienti a svědci, ne provozovatel sám',
    'server sám (seed, reset, upozornění přednášejícího) zapisovat může i bez pověření',
  ],
});

export const federationXRay = defineXRay({
  id: 'feature.federation',
  title: 'Dvě města',
  owner: OWNER,
  summary:
    'Beroun a Králův Dvůr vedle sebe: kdo koho uznává, kdo je komu svědkem a co se v kterém městě právě děje. Občan Berouna je v Králově Dvoře hned návštěvníkem.',
  records:
    'Čte uznání instancí (city.beroun.trust.recognition), počty záznamů obou instancí a veřejné události z displeje. Potvrzení stupně (city.beroun.actor.credential) čte druhé město přímo ze záznamu domovského města.',
  signer: 'Uznání podepisuje klíč každého města. Nic se tu nepodepisuje.',
  storage:
    'Každé město by mělo vlastní úložiště a vlastního provozovatele. Uznání je veřejný záznam toho města, které uznává.',
  audience: 'Všichni. Uznání i počty jsou veřejné.',
  real: [
    'dvě instance s vlastními klíči a vzájemným podepsaným uznáním',
    'stupeň návštěvníka ve druhém městě se počítá z potvrzení domovského města a z uznání, ne z kopie údajů',
    'počty záznamů a návštěvníků z druhého města jsou ze skutečných dat',
  ],
  simulated: [
    'obě instance běží na jednom serveru dema se společnou databází',
    'výměna potvrzení mezi městy je zjednodušená: druhé město čte záznam ze stejné databáze, nic se neposílá po síti',
    'zaslepené porovnání otisků proti duplicitním účtům se nedělá',
    'svědci nic nespolupodepisují',
  ],
});

export const xrayOverviewXRay = defineXRay({
  id: 'feature.xray-overview',
  title: 'Jak to funguje',
  owner: OWNER,
  summary:
    'Všechny popisy rentgenu pohromadě: u každé obrazovky, co je v demu skutečné a co naoko. Popis bez obou částí je chyba a stránka ho vypíše nahoře.',
  records: 'Nic se nečte ani nevytváří. Popisy jsou součástí aplikace.',
  signer: 'Nikdo.',
  storage: 'Popisy leží v kódu aplikace vedle obrazovek, které popisují.',
  audience: 'Kdokoli s demem, popisy jsou veřejné stejně jako kód.',
  real: [
    'seznam je úplný: obsahuje každý popis, který aplikace zná, i obrazovky, kde zrovna nejsi',
  ],
  simulated: ['popisy píší lidé; že sedí na skutečné chování, hlídají testy jen zčásti'],
});

export const presenterXRay = defineXRay({
  id: 'display.presenter',
  title: 'Ovládání prezentace',
  owner: OWNER,
  summary:
    'Skrytá stránka přednášejícího: přepíná scény displeje, vydá krizové upozornění, spustí otázku týdne, sníží prahy, zrychlí čas, odebere pověření a resetuje demo.',
  records:
    'Upozornění (city.beroun.city.alert), otázka týdne (city.beroun.vote.poll), pověření a jeho odvolání vznikají jako skutečné záznamy. Scéna, rychlost času a počítadlo resetů jsou stav serveru, ne záznamy.',
  signer:
    'Záznamy podepisuje klíč města na serveru. Přednášející se prokazuje vlastním kódem (PRESENTER_CODE), ne klíčem.',
  storage:
    'V ostrém provozu by nic takového nebylo: krizové upozornění vydává úřad, hlasování instituce. Je to pomůcka dema.',
  audience: 'Jen přednášející s kódem. Výsledek (upozornění, otázka) vidí všichni.',
  real: [
    'reset do výchozího stavu během pár vteřin; připojené telefony se do pěti vteřin samy vrátí na začátek',
    'upozornění, otázka týdne a pověření jsou podepsané záznamy, které server přijme stejně jako jiné',
    'snížení prahů a zrychlení času platí na serveru hned pro všechny',
  ],
  simulated: [
    'kód přednášejícího je jedno heslo v proměnné prostředí, bez účtu a bez omezení pokusů',
    'zrychlený čas posouvá jen hodiny v aplikaci a lhůtu odpovědi na návrh; záznamy dál nesou skutečný čas',
  ],
});

export const preflightXRay = defineXRay({
  id: 'display.preflight',
  title: 'Kontrola před prezentací',
  owner: OWNER,
  summary:
    'Stav všeho, na čem demo stojí: server, data, AI, upozornění, mapa, pověření, čas od resetu.',
  records: 'Nic nevzniká. Server počítá záznamy a čte své nastavení (bez hodnot klíčů).',
  signer: 'Nikdo.',
  storage: 'Nic se neukládá.',
  audience:
    'Kdo má přístupový kód. Hodnoty tajných klíčů se nikdy neukazují, jen jestli jsou nastavené.',
  real: ['všechny údaje jsou ze živého serveru'],
  simulated: [
    'jestli opravdu jde internet (OpenAI, dlaždice map), kontrola nezkouší, říká jen, co je nastavené',
  ],
});

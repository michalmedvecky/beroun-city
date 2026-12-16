import { defineXRay } from '@beroun/ui';

/* X-ray descriptions of the badges feature (package 10): badges, challenges, Berounské hodiny. */

const OWNER = '10-spolky-a-vyzvy';

export const badgesXRay = defineXRay({
  id: 'feature.badges',
  title: 'Odznaky a výzvy',
  owner: OWNER,
  summary:
    'Odznaky za skutečné věci venku, výzvy ze série odznaků, soutěž skupin a Berounské hodiny za dobrovolnou práci.',
  records:
    'Čte odznaky (city.beroun.community.badge), výzvy (city.beroun.community.challenge), nabídky práce (volunteerShift), potvrzení hodin (hoursConfirmation) a výměny kreditu (rewardRedemption).',
  signer:
    'Odznak podepisuje ten, kdo ho získal, klíčem svého zařízení. Důkazem v záznamu je kód, který podepsal klíč člena pořadatele. Potvrzení hodin podepisuje člen instituce, která práci nabídla.',
  storage:
    'V ostrém provozu leží odznaky ve schránce člověka a výzvy v úložišti instituce, která je vyhlásila. V demu je všechno v jedné databázi serveru dema.',
  audience:
    'Odznak je výchozí neveřejný, člověk volí, které ukáže na profilu. Potvrzené hodiny a výměny vidí jen člověk a instituce. Výzvy jsou veřejné.',
  real: [
    'odznaky, výzvy, nabídky práce, potvrzení hodin a výměny jsou skutečné podepsané záznamy',
    'kód odznaku je skutečně podepsaný a server ho ověří: podpis, čas a to, že ho podepsal člen pořadatele',
  ],
  simulated: [
    'odměny za hodiny (vstup na bazén, do muzea) jsou vymyšlené a karta s kódem nikde neplatí',
    'zkouška „bez druhého telefonu“ podepisuje kód klíčem postavy z přepínače rolí v tomhle prohlížeči',
  ],
});

export const collectionXRay = defineXRay({
  id: 'badges.collection',
  title: 'Moje odznaky',
  owner: OWNER,
  summary: 'Sbírka odznaků a volba, které z nich uvidí ostatní na tvém profilu.',
  records:
    'Čte tvoje odznaky (city.beroun.community.badge). Přepnutí „ukázat“ vytvoří nový záznam odznaku se stejným důkazem a starý odvolá záznamem city.beroun.record.retraction.',
  signer: 'Klíč tohoto zařízení. Server ověří podpis a že důkaz v odznaku už jednou prošel.',
  storage:
    'V ostrém provozu v tvé schránce na úložištích platformy. V demu v databázi serveru dema. Odznaky neexpirují, aby je anonymní identita po ověření neztratila.',
  audience:
    'Jen ty, dokud odznak neukážeš. Veřejný odznak uvidí každý, kdo otevře tvůj profil. Odvolaný záznam se přestane zobrazovat, ale zůstane otisk v seznamu.',
  real: [
    'odznaky patří identitě: anonymní identita je sbírá a po ověření jí zůstanou, protože se číslo identity nemění',
    'soukromí odznaku je skutečné: neveřejný záznam server nikomu jinému nevydá',
  ],
  simulated: [
    'neověřuje se, že jsi na místě skutečně byl, jen že ukazuješ čerstvý kód od pořadatele',
  ],
});

export const scanXRay = defineXRay({
  id: 'badges.scan',
  title: 'Skenování kódu',
  owner: OWNER,
  summary:
    'Naskenuješ měnící se kód na místě a dostaneš odznak. Starý nebo podvržený kód aplikace odmítne a řekne proč.',
  records:
    'Vytváří odznak (city.beroun.community.badge) s kódem jako důkazem. Kód je podepsaný (kind „badge“) a platí 30 vteřin.',
  signer:
    'Záznam odznaku podepíšeš ty. Kód v něm podepsal klíč člena pořadatele; server zkontroluje podpis, čas, odznak a že klíč patří členovi té instituce.',
  storage: 'V ostrém provozu v tvé schránce, v demu v databázi serveru dema.',
  audience: 'Jen ty. Kód je v záznamu jako důkaz, vidí ho tedy každý, kdo záznam smí číst.',
  real: [
    'ověření kódu je skutečné, v aplikaci i na serveru: podvržený kód, kód cizí instituce a kód starý přes půl minuty server odmítne',
    'kód jen pro jednoho člověka ho nepustí k nikomu jinému; vlastní kód si odznak nezískáš',
  ],
  simulated: [
    'kdo vyfotí kód a pošle ho dál do půl minuty, odznak dostane. Víc než časové okno demo nehlídá (ostrý provoz by přidal polohu nebo druhý faktor)',
    'tlačítka „simulovat“ dělají kód za pořadatele v tomhle prohlížeči, jinak by ke zkoušce byl potřeba druhý telefon',
  ],
});

export const challengesXRay = defineXRay({
  id: 'badges.challenges',
  title: 'Výzvy',
  owner: OWNER,
  summary: 'Řady odznaků s postupem a žebříček skupin (spolků a tříd). Žebříček jednotlivců není.',
  records:
    'Čte výzvy (city.beroun.community.challenge) a tvoje odznaky. Vyhlášení nové výzvy vytvoří záznam výzvy za instituci.',
  signer:
    'Výzvu podepisuje člen instituce, za kterou ji vyhlašuje (klíč jeho zařízení, v záznamu „actingFor“).',
  storage:
    'V ostrém provozu v úložišti instituce, která výzvu vyhlásila. V demu v databázi serveru dema.',
  audience:
    'Výzvy jsou veřejné. Žebříček ukazuje jen součty za skupiny; kdo kolik odznaků má, z něj nepoznáš.',
  real: [
    'výzvy jsou skutečné podepsané záznamy a odznak jde zapsat jen k odznaku, který výzva obsahuje',
    'součty skupin počítá server ze skutečných odznaků členů, včetně těch, které si členové nechali neveřejné',
  ],
  simulated: [
    'skupinu tvoří členové instituce druhu spolek nebo škola; třída je v demu jen škola s členy',
  ],
});

export const organizerXRay = defineXRay({
  id: 'badges.organizer',
  title: 'Obrazovka pořadatele',
  owner: OWNER,
  summary: 'Měnící se kód odznaku na telefonu nebo na plátně a kód jen pro jednoho člověka.',
  records:
    'Nevytváří záznam. Podepisuje kód (kind „badge“) s odznakem, výzvou a institucí. Nový kód vznikne vždy dřív, než starý vyprší.',
  signer:
    'Klíč tvého zařízení. Server pak pozná, že patří členovi instituce, za kterou kód ukazuješ.',
  storage: 'Kód nikde neleží, žije jen na obrazovce. Až ho někdo naskenuje, vznikne jeho odznak.',
  audience:
    'Kód vidí každý, kdo je u obrazovky. Platí chvíli a nejde z něj poznat, kdo ho skenoval.',
  real: [
    'kód je skutečně podepsaný klíčem pořadatele a server ho ověří',
    'kód jen pro jednoho člověka vznikne z jeho podepsaného kódu kámoše a platí dvě minuty',
  ],
  simulated: [
    'demo nehlídá, kolik lidí kód skenuje; prezentace „byl jsem u toho“ je jen odznak bez výzvy',
  ],
});

export const hoursXRay = defineXRay({
  id: 'badges.hours',
  title: 'Berounské hodiny',
  owner: OWNER,
  summary:
    'Dobrovolná práce za kredit: nabídka, přihlášení, potvrzení hodin pořadatelem a výměna za odměnu od města.',
  records:
    'Čte nabídky práce (volunteerShift), přihlášky (city.beroun.community.attendance), potvrzení hodin (hoursConfirmation) a výměny (rewardRedemption). Vytváří je při nabídnutí, přihlášení, potvrzení a výměně.',
  signer:
    'Nabídku a potvrzení hodin podepisuje člen instituce, přihlášku a výměnu ty. Potvrdit nejde vlastní hodiny ani práci, na kterou ses nepřihlásil.',
  storage:
    'V ostrém provozu by potvrzení hodin leželo v úložišti instituce a ve tvé schránce. V demu v databázi serveru dema.',
  audience:
    'Nabídky jsou veřejné. Přihlášku vidí jen pořadatel, potvrzení hodin a výměny jen ty a instituce.',
  real: [
    'kredit vznikne jen potvrzením pořadatele: server odmítne výměnu, na kterou nemáš potvrzené hodiny',
    'hodiny, přihlášky a výměny jsou skutečné podepsané záznamy a viditelnost hlídá server',
  ],
  simulated: [
    'odměny od města (bazén, muzeum, knihovna) jsou vymyšlené, karta s kódem nikde neplatí',
    'město se do Berounských hodin v demu nezapojilo: nabídky vytváří uživatelé demo institucí',
  ],
});

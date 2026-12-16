import { defineXRay } from '@beroun/ui';

/*
 * X-ray descriptions of the identity feature (package 03). Every screen has its
 * own, because every step creates or shows a different record.
 */

const OWNER = '03-identita';

const SERVER_SEES =
  'v demu server vidí všechno, co dostane (neveřejné záznamy čte, šifrování obsahu je věc dalších balíků)';

export const identityXRay = defineXRay({
  id: 'feature.identity',
  title: 'Já a ověření',
  owner: OWNER,
  summary:
    'Rozcestí identity: kdo jsi v demu, jaký máš stupeň a kam jít pro ověření, kámoše, další zařízení, obnovu, dítě nebo instituci.',
  records:
    'Čte identitu (city.beroun.actor.identity), potvrzení stupně (city.beroun.actor.credential) a členství v institucích (city.beroun.org.membership). Nic nového tu nevzniká.',
  signer:
    'Nic se tu nepodepisuje. Čtená potvrzení a členství podepsala instance (Beroun nebo Králův Dvůr) svým klíčem, profil podepsal klíč tvého zařízení.',
  storage:
    'V ostrém provozu leží identita a její záznamy ve schránkách a úložištích platformy, soukromý klíč jen v tvém zařízení. V demu je všechno v jedné databázi serveru dema a klíč v IndexedDB prohlížeče (nejde z něj vytáhnout).',
  audience:
    'Veřejně je vidět jen přezdívka a stupeň. Dětské potvrzení vidí jen dítě a rodič. Ostatní jsou veřejné záznamy.',
  real: [
    'klíč zařízení (Ed25519 ve WebCrypto) vznikne při prvním otevření a nikdy neopustí prohlížeč',
    'identita je skutečný podepsaný záznam, server ho ověřuje stejným kódem jako v prohlížeči',
    'stupeň je skutečné potvrzení podepsané klíčem instance a server podle něj povoluje typy záznamů',
    'postavy z přepínače jsou skutečné identity s vlastními klíči, vlastní identitu přepnutím neztratíš',
  ],
  simulated: [
    'ověření bankou, státní identitou a úřadem je naoko (viz rentgen jednotlivých cest)',
    'postavy si stupeň a členství vezmou na požádání: server jim ho dá bez jakéhokoli ověření',
    'anonymní identita po 30 dnech bez použití zanikne, v demu to nikdo nezažije; lhůtu jde zkrátit proměnnou prostředí',
  ],
});

export const profileXRay = defineXRay({
  id: 'identity.profile',
  title: 'Profil',
  owner: OWNER,
  summary: 'Přezdívka, volitelně skutečné jméno. Veřejně je vidět přezdívka a stupeň.',
  records:
    'Při uložení vznikne záznam city.beroun.actor.identity (identita) s přezdívkou, případně jménem a volbou, jestli se jméno ukáže. Platí poslední záznam.',
  signer: 'Klíč tohoto zařízení. Server ověří podpis a že klíč patří k identitě.',
  storage:
    'V ostrém provozu v tvé schránce na úložištích platformy, veřejně čitelný. V demu v databázi serveru dema. Záznam identity neexpiruje.',
  audience:
    'Přezdívku a stupeň uvidí každý. Skutečné jméno jen tehdy, když ho výslovně zapneš. Jméno ale vždy zůstane v záznamu, i když se neukazuje.',
  real: [
    'podepsaný záznam identity, server ho ověřil a uložil',
    'skutečné jméno se ukáže jen s tvým zapnutím',
  ],
  simulated: [
    'skryté jméno není tajné: je v záznamu, který server vidí a může vydat. Skrývá se jen v obrazovkách aplikace',
    'nic neověřuje, že skutečné jméno je tvoje',
  ],
});

export const verifyXRay = defineXRay({
  id: 'identity.verify',
  title: 'Ověření: tři cesty',
  owner: OWNER,
  summary:
    'Rozcestí ověření. Banka nebo státní identita, úřad na přepážce, nebo rodič u dítěte. Všechny tři cesty jsou v demu naoko.',
  records:
    'Nic tu nevzniká. Každá cesta končí potvrzením city.beroun.actor.credential (stupeň, věková skupina, případně rodič).',
  signer: 'Potvrzení podepisuje ověřovací služba instance klíčem instance, ne ty.',
  storage:
    'V ostrém provozu leží potvrzení v úložištích instance a jeho vydání by předcházelo skutečné ověření u banky, státu nebo úřadu. V demu v databázi serveru dema.',
  audience: 'Stupeň je veřejný. Dětské potvrzení vidí jen dítě a rodič.',
  real: [
    'potvrzení stupně podepsané klíčem instance je skutečný záznam',
    'server podle stupně povoluje nebo zakazuje typy záznamů',
  ],
  simulated: [
    'žádná banka, stát ani úřad se neptá: demo ti dá stupeň, který si vybereš z těch, které cesta dává',
    'nevratný otisk proti duplicitám a rok narození se v demu nepočítají ani neukládají',
  ],
});

export const bankXRay = defineXRay({
  id: 'identity.verify.bank',
  title: 'Ověření bankou nebo státní identitou',
  owner: OWNER,
  summary:
    'Výběr banky nebo státní identity, přesměrování, souhlas a návrat. Na konci si vybereš, jaký stupeň ti vyšel.',
  records:
    'Po návratu vznikne potvrzení city.beroun.actor.credential se stupněm (návštěvník nebo občan), věkovou skupinou dospělý a způsobem ověření (bank nebo stateId).',
  signer:
    'Klíč instance (Beroun nebo Králův Dvůr), na žádost podepsanou tvým klíčem zařízení. Server ověří, že žádost přišla od platné identity.',
  storage:
    'V ostrém provozu v úložištích instance. Banka ani stát by nepředali jméno ani datum narození, jen potvrzení „je to on a bydlí tady“. Státní identitu smí pro město napojit jen obec jako orgán veřejné moci. V demu v databázi serveru dema.',
  audience: 'Stupeň uvidí každý, nic dalšího se neukládá.',
  real: [
    'potvrzení stupně je skutečný záznam podepsaný klíčem instance',
    'žádost o potvrzení podepisuješ klíčem zařízení a server ji ověřuje',
    'po potvrzení ti server opravdu povolí psát (příspěvky, nabídky, kámoše)',
  ],
  simulated: [
    'banka a státní identita jsou kulisy: nikam se nepřihlašuješ, žádný skutečný poskytovatel se nevolá',
    'stupeň si vybereš sám; ostrá služba by ho určila podle toho, co o tobě ví stát a banka',
    'nevratný otisk proti duplicitám a rok narození: v demu se nepočítají, jeden člověk si může ověřit deset účtů',
  ],
});

export const officeXRay = defineXRay({
  id: 'identity.verify.office',
  title: 'Ověření na úřadě',
  owner: OWNER,
  summary:
    'Ukážeš kód na přepážce, úředník ho potvrdí ze svého pracoviště. Takhle se dá získat stupeň „bydlí v Berouně“.',
  records:
    'Ukazuje se podepsaný kód (druh verify-office). Po potvrzení úředníkem vznikne potvrzení city.beroun.actor.credential (způsob office).',
  signer:
    'Kód podepisuje klíč tvého zařízení a platí 15 minut. Potvrzení pak podepisuje klíč instance na žádost úředníka, kterého server pozná podle členství v odboru nebo úřadu.',
  storage:
    'V ostrém provozu by úředník zkontroloval doklad a potvrzení by leželo v úložištích instance. V demu v databázi serveru dema. „Bydlí bez trvalého pobytu“ nejde strojově doložit žádným kanálem, proto úřad.',
  audience: 'Stupeň je veřejný. Kód vidí ten, komu ho ukážeš.',
  real: [
    'kód je skutečně podepsaný a krátce platí; podvržený nebo prošlý kód server odmítne',
    'potvrzovat smí jen skutečný člen odboru nebo úřadu téhle instance, to server kontroluje podle záznamů o členství',
    'potvrzení je skutečný záznam podepsaný klíčem instance',
  ],
  simulated: [
    'úředník doklad nekontroluje: jen zaklikne, že to udělal',
    'tlačítko „Potvrdit jako úřednice“ pro předvedení na jednom zařízení použije klíč postavy Úřednice Marie z tohohle prohlížeče; člověk u přepážky by to udělal na svém pracovišti',
    'rok narození ani otisk proti duplicitám se nezjišťují',
  ],
});

export const parentXRay = defineXRay({
  id: 'identity.verify.parent',
  title: 'Ověření dítěte rodičem',
  owner: OWNER,
  summary:
    'Dítě ukáže kód, rodič ho ze svého účtu potvrdí a tím vznikne dětský účet s vazbou na rodiče.',
  records:
    'Ukazuje se podepsaný kód (druh verify-parent). Po potvrzení vznikne neveřejné potvrzení city.beroun.actor.credential se stupněm, věkovou skupinou a rodičem (guardian).',
  signer:
    'Kód podepisuje klíč dítěte. Potvrzení podepisuje klíč instance na žádost rodiče; server ověří, že rodič je sám ověřený jako bydlící nebo občan a že dítě nemá vyšší stupeň než on.',
  storage:
    'V ostrém provozu v úložištích instance, čitelné jen dítěti a rodiči. V demu v databázi serveru dema; server záznam vidí.',
  audience:
    'Dětské potvrzení čte jen dítě a rodič. Stupeň dítěte je ale veřejný stejně jako u každého.',
  real: [
    'vazba na rodiče je skutečná v záznamech: server podle ní pouští rodiče k nastavení dítěte',
    'kód je podepsaný a krátce platí, podvržený nebo prošlý server odmítne',
    'dítě nemůže mít vyšší stupeň než rodič',
  ],
  simulated: [
    'nikdo neověřuje, že rodič je opravdu rodič: stačí, že potvrdí kód',
    'věková skupina je to, co rodič vybere, ne ověřený rok narození',
    'tlačítko „Potvrdit jako rodič“ pro předvedení použije klíč postavy Maminka Hana z tohohle prohlížeče',
  ],
});

export const friendsXRay = defineXRay({
  id: 'identity.friends',
  title: 'Kámoši',
  owner: OWNER,
  summary:
    'Jeden ukáže QR kód, druhý ho naskenuje kamerou. Kód je podepsaný a platí dvě minuty. Kámošství vznikne, když ho zapíšou oba.',
  records:
    'Skenující zapíše záznam city.beroun.actor.friendship s kódem druhého jako důkazem. Druhý ho potvrdí vlastním záznamem. Kámošem je ten, kdo má záznamy od obou.',
  signer:
    'Záznam podepisuje klíč zařízení toho, kdo ho zapisuje. Kód kámoše podepsal klíč jeho zařízení; server ověří podpis, platnost a že klíč patří k identitě v kódu.',
  storage:
    'V ostrém provozu v schránkách obou lidí, veřejně čitelné (kdo je čí kámoš, je veřejné). V demu v databázi serveru dema.',
  audience: 'Kámošství je veřejný záznam. Dětské kámoše počítá server až po schválení rodiče.',
  real: [
    'podepsané kódy: podvržený, cizí nebo prošlý kód aplikace i server odmítnou a řeknou proč',
    'QR kód a skenování kamerou (jsQR) fungují mezi dvěma telefony',
    'kámošství jsou skutečné záznamy a vzniká až dvěma zápisy',
  ],
  simulated: [
    '„Simulovat sken“ použije klíč postavy z tohohle prohlížeče a za ni kámošství rovnou potvrdí. Na dvou telefonech se potvrzuje ručně',
    'kód podepisuje klíč zařízení, ne klíč platformy, jak to popisuje návrh; ověřuje se přes server, který zná klíče identit',
    'kámošství není soukromé: ostrý provoz by ho možná schoval do šifrované vrstvy',
  ],
});

export const devicesXRay = defineXRay({
  id: 'identity.devices',
  title: 'Zařízení a klíče',
  owner: OWNER,
  summary: 'Seznam klíčů tvé identity, zamknutí klíče a připojení dalšího zařízení přes QR kód.',
  records:
    'Připojení zapíše city.beroun.actor.deviceKey (nový klíč k identitě). Zamknutí zapíše city.beroun.actor.keyRevocation: klíč přestává platit od okamžiku, kdy server záznam přijal.',
  signer:
    'Připojení podepisuje stávající platný klíč tvé identity; nové zařízení svůj kód podepíše novým klíčem, takže se ví, že klíč opravdu drží. Zamknout smí kterýkoli platný klíč identity.',
  storage:
    'V ostrém provozu v úložištích platformy, veřejně čitelné. Soukromé klíče jsou jen v zařízeních. V demu v databázi serveru dema.',
  audience: 'Připojení a zamknutí klíčů jsou veřejné záznamy (klíče jsou veřejné části).',
  real: [
    'nový klíč vzniká v druhém zařízení a nikdy ho neopustí',
    'revokace je skutečná: nové záznamy zamčeným klíčem server odmítne, starší dál ukazuje',
    'kód pro připojení je podepsaný novým klíčem a platí 5 minut',
  ],
  simulated: [
    '„Připojit simulované zařízení“ vyrobí druhý klíč v tomhle prohlížeči místo druhého telefonu',
    'klíč v prohlížeči je křehčí než v telefonu: Safari maže data stránky po sedmi dnech bez použití, pokud si ji nepřidáš na plochu',
  ],
});

export const recoveryXRay = defineXRay({
  id: 'identity.recovery',
  title: 'Ztratil jsem mobil',
  owner: OWNER,
  summary:
    'Obnova identity na novém zařízení přes banku, úřad, rodiče nebo tři kámoše. Starý klíč dostane záznam „neplatí od okamžiku T“.',
  records:
    'Nové zařízení vyrobí nový klíč a podepsaný kód (druh recovery). Po potvrzení instance zapíše city.beroun.actor.deviceKey (nový klíč k identitě) a city.beroun.actor.keyRevocation pro staré klíče.',
  signer:
    'Kód podepisuje nový klíč. Připojení klíče a revokaci podepisuje klíč instance. Potvrzuje banka (naoko), úředník z odboru, rodič nebo tři kámoši; kámoše server pozná podle záznamů o kámošství.',
  storage:
    'V ostrém provozu v úložištích instance. Průběh obnovy (kdo už potvrdil, kolik zbývá čekat) by držela ověřovací služba. V demu žije průběh jen v paměti serveru a po restartu se začíná znovu. Soukromé konverzace se ztrátou mobilu zmizí.',
  audience:
    'Připojení klíče a revokace jsou veřejné záznamy. Průběh obnovy vidí ten, kdo má kód, a původní zařízení.',
  real: [
    'revokace a připojení nového klíče jsou skutečné záznamy: starý klíč po obnově nové záznamy neprojdou, staré zůstanou',
    'potvrzení úředníkem, rodičem i kámoši server opravdu kontroluje (člen úřadu, vazba rodiče, kámošství oběma směry, tři různí lidé)',
    'původní zařízení může obnovu v čekací lhůtě zastavit',
  ],
  simulated: [
    'banka je kulisa: „potvrdí“ cokoli. Demo ale chce, aby identita byla dřív ověřená',
    'čekací lhůta u kámošů má v ostrém provozu 48 hodin, v demu 2 minuty a jde přeskočit tlačítkem',
    'obnova hledá identitu podle přezdívky; banka by ji našla podle nevratného otisku',
    'zálohy soukromých konverzací neexistují, návrh pro ně nechává místo',
  ],
});

export const childrenXRay = defineXRay({
  id: 'identity.children',
  title: 'Dítě a rodič',
  owner: OWNER,
  summary:
    'Rodič vidí děti, které potvrdil, a nastavuje, co smějí: recept feedu, schvalování kámošů a reakce na nabídky.',
  records:
    'Nastavení je záznam city.beroun.actor.guardianSettings (neveřejný, čte ho rodič a dítě). Recept feedu pro dítě je city.beroun.feed.recipe s odkazem na dítě a zámkem.',
  signer:
    'Klíč zařízení rodiče. Server ověří, že rodič je v potvrzení dítěte uvedený jako guardian; od jiného člověka záznam nepřijme. Zamčený recept dítě nepřepíše.',
  storage:
    'V ostrém provozu v úložištích instance, nastavení šifrované pro rodiče a dítě. V demu v databázi serveru dema; server nastavení vidí.',
  audience: 'Nastavení vidí rodič a dítě. Recept je veřejný předpis, ne obsah.',
  real: [
    'nastavení a zamčený recept jsou skutečně podepsané záznamy, server hlídá, kdo je smí psát',
    'kámoše dítěte počítá server až po schválení rodičem',
  ],
  simulated: [
    'pravidla „dítě do 15 let reaguje jen se schválením“ a „příspěvky dětí jsou šifrované“ vynucují až služby (Dění, Sousedé) a šifrování; tahle obrazovka jen ukládá volbu rodiče',
    'neveřejnost nastavení je jen označení: server záznam vidí',
  ],
});

export const institutionsXRay = defineXRay({
  id: 'identity.institutions',
  title: 'Instituce a členové',
  owner: OWNER,
  summary:
    'Odbor, škola, spolek nebo podnik je identita se skutečným názvem a seznamem členů s rolemi: správce, člen, jen čtení.',
  records:
    'Instituce je záznam city.beroun.org.institution, členství city.beroun.org.membership (role admin, member, readonly, removed). Platí poslední členství pro dvojici instituce a člen.',
  signer:
    'Instituci zakládá klíč instance. Členy jmenuje instance nebo správce instituce svým klíčem zařízení s odkazem na instituci. Server ověří, že správce je ve svém posledním členství správcem.',
  storage:
    'V ostrém provozu v úložištích instance, veřejně čitelné. V demu v databázi serveru dema.',
  audience:
    'Instituce a její členové jsou veřejní. Odebraný člen přestane psát za instituci a číst, co jí patří.',
  real: [
    'seznam členů je podepsaný a role skutečně rozhoduje, kdo smí psát za instituci',
    'odebraný člen ztratí přístup hned, protože server čte poslední členství',
    'kdo není správce, členy nejmenuje',
  ],
  simulated: [
    'instituci v ostrém provozu zakládá město po ověření žádosti; v demu ji založí kdokoli ověřený a server ji podepíše klíčem instance',
    'k založení nikdo neověřuje, že instituce existuje (spolek, podnik): jsou to ukázkové instituce',
    SERVER_SEES,
  ],
});

export const confirmXRay = defineXRay({
  id: 'identity.confirm',
  title: 'Potvrdit někoho',
  owner: OWNER,
  summary:
    'Pracoviště úředníka a rodiče: vložíš nebo naskenuješ kód člověka a potvrdíš ho. Podle druhu kódu jde o ověření na úřadě, ověření dítěte nebo obnovu identity.',
  records:
    'Podle kódu: potvrzení city.beroun.actor.credential (úřad, rodič), nebo krok obnovy, která nakonec zapíše city.beroun.actor.deviceKey a city.beroun.actor.keyRevocation.',
  signer:
    'Tvůj klíč zařízení podepisuje žádost o potvrzení. Samotné potvrzení pak podepíše klíč instance. Server ověří, že smíš: že jsi člen úřadu, rodič dítěte, nebo kámoš.',
  storage:
    'Viz ověření a obnova. V demu v databázi serveru dema, rozpracovaná obnova jen v paměti.',
  audience: 'Výsledek (stupeň, nový klíč) je veřejný, kód vidíš jen ty.',
  real: [
    'server kontroluje, že potvrzující je opravdu člen úřadu, rodič nebo kámoš',
    'podvržený, cizí nebo prošlý kód server odmítne a řekne proč',
  ],
  simulated: [
    'úředník doklad nekontroluje: zaškrtnutím jen potvrdí, že to udělal',
    'rodič se neověřuje jako rodič dítěte, jen se bere jeho slovo',
  ],
});

# Poznámky k balíku 07 Zprávy a úřad

## Zkouška šifrování přes MLS: výsledek

**Rozhodnutí: v demu zprávy nejsou šifrované.** Jdou přes server čitelně, rozhraní i rentgen to říkají (štítek „nešifrováno (demo)“ v každé konverzaci a každém případu, řádek v „naoko“). Zkouška byla zhruba hodinová, ne dvoudenní, a nedopadla tak jasně, aby se na ni dalo spolehnout. Zadání říká, že šifrování se použije, jen když poběží spolehlivě včetně Safari na iPhonu. To jsem ověřit nemohl.

**Co jsem zkoušel (registr npm, prosinec 2026):**

| Knihovna | Verze | Poznámka |
|---|---|---|
| `ts-mls` | 2.0.0 (MIT, naposledy vydaná 6. 12. 2026) | úplný RFC 9420 v TypeScriptu, jedna závislost `@hpke/core`, README výslovně říká, že neprošla bezpečnostním auditem |
| `mls-ts` | 0.1.0 | velmi mladá, 3,9 MB |
| `@vanishing.page/webcrypto-mls` | 0.1.0 | velmi mladá |
| `@kumiai/mls` | 0.13.7 | nadstavba pro jiný projekt (Enkaku) |
| `@matrix-org/matrix-sdk-crypto-wasm` | 19.3.0 | Olm a Megolm, ne MLS |
| OpenMLS | | pod názvy `openmls` a `@openmls/wasm` na npm není |

**Co se povedlo (vše s `ts-mls` 2.0.0, sada MLS_128_DHKEMX25519_AES128GCM_SHA256_Ed25519):**

- V Node 22: Alice založí skupinu, přidá Boba přes KeyPackage a Welcome, pošle zprávu, Bob ji dešifruje (37 ms včetně generování klíčů). Stav skupiny jde zapsat a znovu načíst (`clientStateEncoder` a `clientStateDecoder`, asi 1,2 kB).
- Totéž v Chromiu z Playwrightu, kód svázaný esbuildem do jednoho souboru (574 kB), ve dvou čerstvých kontextech, každý prošel celý scénář. Pozor: obě strany běžely v jedné stránce, nejde o skutečné doručování mezi dvěma kontexty.
- Zjištěná drobnost: i základní sada potřebuje nainstalovat `@noble/hashes`, `@noble/curves` a `@noble/ciphers` (verze 2.4.0), i když je README uvádí jen pro jiné sady.

**Co jsem nezkoušel a co by bylo nutné, než se to dá do dema:**

- Doručovací služba na serveru: adresář KeyPackage (každé zařízení jich vystaví víc), doručování Welcome a commitů, řazení commitů, když dva píší naráz.
- Uložení stavu skupiny v IndexedDB v každém zařízení a co se stane, když ho prohlížeč smaže. Safari smí mazat data webu, který se dlouho neotevřel (u webu, který není přidaný na plochu, to bývá po sedmi dnech; přesné podmínky je třeba ověřit). Ztracený stav znamená, že zprávy nejdou přečíst.
- Více zařízení jednoho člověka (každé je v MLS vlastní člen skupiny), skupiny odborů s výměnou členů (každé odebrání je commit), anonymní klíče a vazba na klíče identity z balíku 03.
- Výkon u větších skupin, velikost balíku v PWA.

**Co musí člověk vyzkoušet na iPhonu (a androidu), než se šifrování vezme znovu:**

1. Stránka s tím zkušebním scénářem (generování KeyPackage, vytvoření skupiny, přidání člena, zpráva, dešifrování) v Safari na iPhonu a v Chromu na Androidu. Hlavně: WebCrypto Ed25519 a X25519 v dané verzi Safari (stejná otázka jako podpis záznamů, viz poznámky balíku 02).
2. Stav skupiny v IndexedDB přežije zavření Safari, zamknutí telefonu a týden nepoužívání, a to i u webu přidaného na plochu.
3. Dva telefony skutečně doručující přes server (Welcome po jednom, zprávy po druhém).

Kdyby všechno prošlo, hotové je jádro: `payload` zprávy už je jen text v obálce, kódování `mls` a viditelnost `encrypted` schéma zná (`city.beroun.message.envelope`), takže by se změnilo jen to, co se do `payload` píše, a přibyla by doručovací služba. Rentgen zpráv by se pak přepsal. Zkušební skripty v repozitáři nejsou (byly v `/tmp`).

## Změny cizích souborů a schémat

- **Schéma (balík 02), jedna změna, jen přidává:** u `city.beroun.message.envelope` přibylo `subjectField: 'conversation'`, takže se konverzace čte přes `?subject=` a ne celou tabulkou. `TYPES.md` je přegenerovaný. Význam žádného pole se nezměnil.
- **Identita (balík 03), jedna změna chování:** `POST /api/identity/personas/setup` už znovu nepřidá postavu do instituce, ze které ji správce odebral. Bez toho by se Úřednice po každém načtení stránky vrátila do odboru a výměna úředníka by nešla ukázat. Změna je v `apps/server/src/features/identity/directory.ts` (tři řádky). Postava, která ještě členem nebyla, se přidává jako dřív.
- **Identita, `Friends.tsx`:** u kámoše přibyl odkaz „Napsat zprávu“ (otevírá konverzaci z profilu kámoše).
- Společné soubory: po jednom záznamu v obou registrech funkcí, `.env.example` (blok `MESSAGES_EXPIRY_SECONDS`), `docs/slovnicek.md` (šest pojmů).

## Otázky na zadavatele

**Odebraný člen a staré zprávy.** Server vydává neveřejné záznamy podle členství „teď“. Odebraný úředník proto přestane vidět i starší zprávy odboru, a nový člen vidí všechny rozdělané případy včetně historie. Zadání to tak chce („odebraný nové zprávy nevidí, nový vidí rozdělané případy“), ale u šifrovaných zpráv by odebraný dál přečetl to, co už jednou dostal. V demu to rentgen říká.

**Měnící se schránky.** `audience` u zprávy prozrazuje, kdo si s kým píše (už z poznámek balíku 02). Server to v demu vidí a vydává podle toho. Skrývání mezi schránkami je jen v návrhu. Rentgen to říká.

**Uzavřený případ „maže se 30 dní po uzavření“.** Uzavření je nový záznam s expirací 30 dní. První záznam případu žije podle typu až 365 dní a zprávy 30 dní od odeslání. Klient případ schová, když vyprší záznam uzavření. Při dlouhém případu mizí zprávy dřív než případ, a když se případ uzavře až po 29 dnech, zmizí zprávy den po uzavření. Pokud má při uzavření zmizet vše naráz, schéma by potřebovalo, aby úřad mohl stáhnout (`retraction`) i záznamy občana, nebo zprávy případu s expirací vázanou na případ.

**Tlačítko „stát se správcem (naoko)“.** Odbor ze seedu má správce mezi smyšlenými lidmi, které přepínač rolí nepouští. Aby šla výměna úředníka předvést, dal jsem do týmu odboru tlačítko, kterým si ověřený (aspoň návštěvník) vezme roli správce úřadu nebo odboru (`POST /api/office/demo-admin`, podepisuje instance). V ostrém provozu správce jmenuje město. Pokud to zadavatel nechce, stačí smazat route a tlačítko; správcem pak může být postava, kterou balík 03 do přepínače přidá.

**Předání veřejného dotazu jinému odboru.** Odpovědět na dotaz smí jen odbor, kterého se ptali (server to kontroluje), takže předat veřejný dotaz kolegovi z jiného odboru nejde. Předávání je jen u soukromých případů (kolega ve stejném odboru). Stav „předáno dál“ umí seznam zobrazit, ale nic ho v demu nevyrábí. Má jít dotaz přesměrovat na jiný odbor? Je to nový záznam, který schéma nezná.

**Rychlost odpovědí** se počítá z `createdAt` dotazu a odpovědi (čas, který tvrdí zařízení), ne z času přijetí, aby dávala smysl i u seedu se zpětnými daty. Zařízení může čas nepatrně zkreslit; pro demo to stačí.

**Skupiny.** Členy skupiny určuje ten, kdo ji založil, při založení. Přidat člena později v demu nejde (zpráva by musela do `audience` všech nových zpráv a staré zprávy by nový člen neviděl).

**Konverzace se spolkem.** Do konverzace se píše s člověkem, ne s institucí. „Ze spolku“ proto znamená odkaz `/app/zpravy/k/<identita správce>` (balík 10). Konverzace s institucí je v demu jen případ (úřad). Pokud má mít i spolek schránku, patří to do zadání balíku 10.

## Zástupky a co čeká na jiné balíky

- **Medvěd (balík 12).** V konverzaci je „Pozvat Medvěda“ jako viditelný člen a další zprávy jdou i na identitu agenta `assistant`. Odpovídání dodá balík 12, postup je v README zpráv.
- **Nabídka, QR platba, přesné místo (balíky 06, 08).** Rozhraní karty je hotové (`useMessaging().sendCard`), karta platby jen ukazuje text pro QR. Kreslit QR a platit musí balík, který kartu vkládá.

## Co jsem neudělal a proč

- **Šifrování:** viz zkouška výše.
- **Záloha zpráv, napojení na spisovou službu, adresář úřadu:** mimo rozsah.
- **E2E test mazání po 30 dnech:** Playwright běží proti jednomu serveru s výchozí lhůtou 30 dní. Mizení ověřuje serverový test s posunutými hodinami (`apps/server/src/features/office/office.test.ts`) a v demu jde lhůta zkrátit proměnnou `MESSAGES_EXPIRY_SECONDS` (klient ji bere ze serveru a dává do `expiresAt`). Ručně: server se `MESSAGES_EXPIRY_SECONDS=60`, zpráva zmizí z obrazovky do minuty.
- **Skutečné mazání těla po expiraci:** dělá úklid z balíku 02 po `RECORD_PURGE_AFTER_SECONDS`, ne tenhle balík.
- **Zkouška na iPhonu a androidu:** nebyla k dispozici. Obrazovky jsem zkoušel jen v Chromiu na šířce 360 px.

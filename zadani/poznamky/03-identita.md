# Poznámky k balíku 03 Identita

## Změna schémat balíku 02 (jedna, jen přidává)

**Nový typ `city.beroun.actor.guardianSettings` (nastavení dohledu).** Zadání 03 chce, aby rodič „viděl a nastavoval“ schvalování kámošů a reakcí na nabídky. Pro recept feedu stačí `recipe` (má `forIdentity` a `locked`), pro zbytek schéma nebylo. AGENTS.md zakazuje tabulku bokem, proto jsem přidal jeden typ: `child`, `approveFriends`, `allowOfferReactions`, `approvedFriends`. Je neveřejný (čte rodič a dítě), podepisuje ho rodič a server (`hooks.ts`) ho přijme jen od rodiče uvedeného v potvrzení dítěte. Změna je v `packages/records/src/types/identity.ts`, `registry.ts` a přegenerovaném `TYPES.md`. Pokud ho balík 02 chce jinak pojmenovat nebo rozdělit, je to jedna náhrada.

## Otázky na zadavatele

**Stupeň dětského účtu.** docs/02-identita.md neříká, jaký stupeň má dítě. Rodič při potvrzení vybírá stupeň nejvýš takový, jaký má sám; postava Teenager je občan (věková skupina 15 až 18, rodič Maminka Hana).

**Kdo podepisuje kód kámoše.** Návrh (docs/02) říká „kód je podepsaný klíčem platformy“. Zvolil jsem klíč zařízení toho, kdo kód ukazuje, a aplikace i server ověřují, že klíč patří k identitě v kódu (z veřejných klíčů identity). Podvržený kód tak neprojde bez společného tajemství platformy. Pokud má opravdu podepisovat klíč instance, kód by musel vyrábět server.

**Kámoši od stupně návštěvník.** Navazuje na rozhodnutí z balíku 02. Anonymní identita kámoše přidat nemůže. Server to řekne česky a obrazovka odkáže na ověření.

**Co se stane s anonymní identitou po zániku.** Zánik zamkne její klíče (záznam revokace od instance). Profil a to, co veřejně napsala, zůstává, protože záznamy se nemažou, jen expirují. Klient po zániku tiše založí novou anonymní identitu a ukáže vysvětlení. Lhůta je `ANONYMOUS_IDENTITY_TTL_SECONDS` (výchozí 30 dní). Jestli má zaniknout i veřejný profil, je otázka pro zadavatele.

**Obnova zamkne všechny staré klíče.** Po obnově instance zamkne všechny dosud platné klíče identity (ne jen ztracený), protože server neví, který telefon se ztratil. Druhé zařízení si člověk připojí znovu.

**Obnova bankou a úřadem potřebuje ověřenou identitu.** Banka ani úřad nepoznají identitu, která nikdy nebyla ověřená. Anonymní identita se obnoví jen přes tři kámoše. Rodič funguje jen u dětského účtu.

**Čekací lhůta.** Zadání říká „zkrácená“, docs 48 hodin. Výchozí je 2 minuty (`RECOVERY_WAIT_SECONDS`) a jde přeskočit tlačítkem (`RECOVERY_ALLOW_SKIP=false` to zakáže). Zadavatel může chtít delší lhůtu a přeskočení jen pro přednášejícího.

**Kdo smí založit instituci.** V demu každý ověřený (aspoň návštěvník) a stane se správcem. V ostrém provozu zakládá město. Server instituci podepíše klíčem instance bez jakékoli kontroly, že existuje.

**Postavy a instituce.** Úřednice je členka „Odboru dopravy“ (department), trenér správce „Oddílu mladých fotbalistů (ukázkový)“, podnikatel správce „Pekárny U Brány (ukázková)“. Server instituci hledá podle názvu a když chybí, založí ji. Pokud seed (balík 04) zakládá instituce se stejnými názvy, použijí se; pokud s jinými, vzniknou vedle nich.

**Přepínač rolí.** docs/08-demo.md vyjmenovává šest postav, zadání 03 sedm (přibyl podnikatel). Drželo jsem se zadání.

## Rozpory

**Zamčený klíč nemůže číst.** Klient balíku 02 podepisuje i veřejné čtení. Po revokaci server přihlášení zamčeným klíčem odmítne (401), takže zamčené zařízení nic nepřečte, dokud se identita neobnoví. „Staré záznamy dál ukazuje“ platí pro ostatní čtenáře, ne pro zamčené zařízení. Návrh pro balík 02: u veřejných čtení zkusit znovu bez podpisu, když server odpoví 401.

**Zadání: „Anonymní identita smí sbírat odznaky.“** Typ `badge` psát smí anonymní identita (balík 02). Nijak to neověřuji, patří to balíku 10.

## Zástupky místo práce jiných balíků

- **Pravidla služeb podle stupně** (co smí „bydlící“ a co „občan“, děti do 15 let). Vynucují si služby. Dítě na reakce na nabídky: `allowOfferReactions` je uložené, ale ingest hook typů nabídek a reakcí patří balíku 06.
- **Šifrování příspěvků dětí pro kámoše a rodiče** (docs/02): nedělám, patří k šifrování balíků 05 a 07.
- **Rodič a recept feedu.** Hook zajišťuje, že recept pro dítě podepíše jen rodič a dítě zamčený recept nepřepíše. Skládání feedu podle receptu je balík 05.
- **Seed a reset (balík 04).** Uznání mezi Berounem a Královým Dvorem vydává `ensureFederation` při prvním požadavku na `/api/identity` (a seed ho může zavolat sám). Identity v prohlížeči po resetu dema zjistí, že je server nezná, a zaregistrují se znovu (postavy i se stupněm).

## Co jsem neudělal a proč

- **Nevratný otisk proti duplicitám a rok narození.** Zadání je řadí mezi naoko. V demu se nepočítají ani neukládají a rentgen to říká.
- **Zaslepené porovnání otisků mezi městy.** Také naoko. Federace je skutečná jen v uznání mezi instancemi a v tom, že občan jedné je v druhé návštěvník.
- **Skutečné napojení na banku nebo stát.** Mimo rozsah.
- **Zkouška skenování QR mezi iPhonem a Androidem.** K dispozici nebyly telefony. Kreslení a čtení QR (včetně dlouhého podepsaného kódu) jsem ověřil jen testem „zapsat, přečíst“ v jsdom a v Playwrightu přes vložení kódu textem. Kamera (`getUserMedia` a `jsQR`) potřebuje zkoušku na zařízeních, a Ed25519 ve WebCrypto v Safari (viz poznámky balíku 02).
- **Zánik anonymní identity v prohlížeči.** Server část má test (nepoužitá identita přijde o klíče, ověřená ne). Klientskou část (tiché založení nové identity) jsem v Playwrightu neověřoval, protože test server má výchozí lhůtu 30 dní.
- **Zálohy soukromých konverzací při obnově.** Návrh pro ně jen nechává místo.
- **Průběh obnovy v databázi.** Žije v paměti serveru a po restartu se začíná znovu (rentgen to říká).

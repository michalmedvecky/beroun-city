# Poznámky k balíku 05 Dění

## Změna schémat balíku 02 (jedna, jen přidává)

**`guardianSettings.hideLabeled` (nepovinné pole).** Zadání 05 chce, aby se příspěvek se štítkem u dítěte „podle nastavení rodiče“ skryl úplně. Schéma nastavení dohledu (typ z balíku 03) žádné takové nastavení nemělo. Přidal jsem nepovinné `hideLabeled` (chybí = ano, skrýt úplně). Změna je v `packages/records/src/types/identity.ts`, přegenerovaný je `TYPES.md`. Přepínač pro rodiče je v nastavení zdrojů ve Dění („Pro tvoje děti“). Obrazovka dětí v balíku 03 (`features/identity/Children.tsx`) při uložení „kámošů a reakcí“ zapisuje nastavení bez tohoto pole, takže se vrátí výchozí hodnota (skrýt). Chce to buď přenést přepínač tam, nebo pole při uložení zachovat.

## Otázky na zadavatele

**Kdo je „turista“.** Recept má zdroj `tourists`, ale schéma neříká, jak turistu poznat. Zvolil jsem: autor, který má v dané instanci stupeň anonymní nebo návštěvník (a není kámoš ani kámoš kámoše). Rozhodnutí je v `compose.ts` (`whyOf`).

**Zdroj pro „ostatní obyvatele“ chybí.** Příspěvek člověka, který není kámoš, kámoš kámoše ani turista (třeba sousedka z jiné ulice), nepatří do žádného ze zdrojů receptu, takže se ve feedu neukáže. Seed má kolem pěti kámošů na člověka, takže většina lidí je aspoň kámoš kámoše. Pokud mají být vidět i ostatní obyvatelé, schází osmý zdroj „sousedé“ (změna schématu receptu a rozhodnutí zadavatele).

**Záložka „Akce“.** Příspěvek má pole `context` („kam patří“) a značky. Akcí je příspěvek se značkou `akce` nebo s kontextem začínajícím „Akce“. Skutečný kalendář akcí (záznam `community.event`) je v balíku 10, tady se neukazuje.

**Druhy institucí a zdroje.** `office`, `department` jsou radnice; `school`, `library`, `museum` a `other` (například MKC) městské organizace; `club` spolky; `business` podniky. Seed dává MKC druh `other` bez nadřazené instituce, proto ho beru jako městskou organizaci podle druhu, ne podle nadřazené instituce.

**Příspěvky dětí nejsou šifrované.** Typ příspěvku šifrování dovoluje, ale šifrování obsahu pro kámoše a rodiče ani balík 07 zatím nedělá. Dětský příspěvek je v demu veřejný záznam a rentgen to říká. Nic se netvrdí.

**Zamčený recept a rodič.** Rodič recept dítěte nastavuje na obrazovce balíku 03. Dítě ve Dění vidí zámek a přepínače jsou vypnuté; server by přepsání stejně odmítl (hook balíku 03).

**Časové pásmo „den po akci“.** Konec dne po akci počítám v časovém pásmu telefonu.

**Stažený příspěvek.** Server stažený příspěvek nevydává (jen náhrobek), takže ve feedu není kde ho zobrazit. Ukazuji místo něj čtrnáct dní starou kartu „Příspěvek byl stažen“ s veřejným důvodem v záložkách Vše a Radnice. Pokud to má být jinak (třeba na místě původního příspěvku), je potřeba, aby server vydával i autora a čas náhrobku.

## Zástupky místo práce jiných balíků

- **Moderátor (balík 12).** `apps/server/src/features/feed/moderation-stub.ts` vydává štítky `insult`, `threat` a `spam` podle krátkého seznamu slov, jako agent `moderator`. Štítek je obyčejný záznam stejného druhu, jaký bude vydávat balík 12. Až bude skutečný moderátor, vypne se proměnnou `FEED_MODERATION_STUB=false` (a zástupku jde smazat). Štítky s hodnotou `ok` se nezobrazují, `notForKids` je u dospělých jen informace a dítě ho nevidí (podle nastavení rodiče schované nebo za upozorněním).
- **Odvolání.** Autor odvolání podepíše, rozhodnutí člověka přijde s balíkem 12 jako štítek se `negates`, který starý štítek ruší. Zobrazení to už umí (`activeLabels`).
- **„Poslat kámošům“ (balík 07).** Pošle jednu neveřejnou, nešifrovanou obálku zprávy (`message.envelope`, `encoding: plain`, `private`) každému vybranému kámošovi s `conversation` ve tvaru `deni-<konce id>`. Až balík 07 bude mít konverzace, nahradí funkci `share` v `features/feed/actions.ts`.
- **Propojení účtu z jiné sítě.** Naoko. Jméno účtu se uloží jen do prohlížeče, tlačítko „Převzít příspěvek s #brana“ vytvoří příspěvek s `origin` na `example.org`, jehož podpisuje zařízení člověka. V ostrém provozu by ho vytvořil konektor (agent `connector`).

## Co jsem neudělal a proč

- **Zkouška na iPhonu a Androidu.** Žádný telefon, ověřeno jen v Chromiu (Playwright, 360 px). Video se nahrává bez zpracování (jen kontrola velikosti), na telefonech to neproběhlo.
- **Zmenšení videa v telefonu.** Zadání říká „zpracování jen základní“. Fotka se zmenšuje na 1600 px (JPEG), video se jen nahraje.
- **Soutěž radnice pro tvůrce** (bod z katalogu služeb). Není v rozsahu balíku.
- **Šifrování příspěvků dětí.** Naoko, viz výš.

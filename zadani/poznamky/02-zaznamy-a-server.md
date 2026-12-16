# Poznámky k balíku 02 Záznamy a server

## Otázky na zadavatele

**Jmenný prostor typů.** Typy se jmenují `city.beroun.<skupina>.<typ>` (obrácená doména `beroun.city`, podle názvu repozitáře). Platforma má být pro libovolné město, takže pro ostrý provoz by se hodila neutrální doména projektu. Přejmenování je jedna náhrada v definicích typů, ale musí proběhnout dřív, než lexikony někdo použije.

**Identifikátory `did:demo:…`.** Identita člověka je `did:demo:` + začátek otisku prvního klíče, instance `did:demo:instance:<id>`, agent `did:demo:agent:<role>`, instituce `did:demo:org:…`. Metoda `demo` neexistuje a nikde není zapsaná, je to poctivé označení dema. V ostrém provozu `did:plc` nebo `did:web` (průzkum protokolu, kapitola 1). Klíče zařízení jsou skutečný standard `did:key`.

**Výchozí expirace.** docs/01-principy.md říká jen „akce den po konání, nabídky za 30 dní, ostatní nejdéle rok“. Zvolil jsem: příspěvek 90 dní (nejvýš rok), příběh 24 hodin, zpráva 30 dní, uzavřený případ 30 dní, nabídka 30 dní (nejvýš 30, prodloužení = nový záznam), krizové upozornění den (nejvýš 30 dní), ostatní rok. Záznamy identity a důvěry (identita, klíče, revokace, potvrzení, kámošství, instituce, členství, pověření, uznání, seznam, stažení) neexpirují. Odznaky taky ne, aby anonymní identitě zůstaly; je to v rozporu s „ostatní nejdéle rok“, prosím o rozhodnutí. Hodnoty jsou v definicích typů a jdou snadno změnit.

**Archiv záznamů města.** „Záznamy města se archivují a nemažou“ jsem vyložil tak, že veřejný záznam podepsaný instancí nebo napsaný za instituci smí mít expiraci `null`. Neplatí to pro příběhy, krizová upozornění a neveřejné záznamy (případy a zprávy se mažou i u institucí).

**Kámošství od stupně návštěvník.** Tabulka stupňů v docs/02-identita.md dává anonymní identitě jen „číst, ukládat si nastavení, sbírat odznaky“. Kámošství je proto od návštěvníka. Pokud se mají přidávat i anonymní identity (třeba radní, kteří se neověří), stačí změnit `minTier` u typu `friendship`.

**Kdo smí co psát.** Hodnoty `minTier` u typů jsou můj výklad tabulky stupňů: psát (příspěvky, nabídky, reakce, zprávy, dotazy, závady, návrhy) od návštěvníka; recept a odznaky i anonymní. Rozdíl „bydlí v Berouně“ a „občan“ u hlasování řeší vyhlášení hlasování (`eligibility`), ne typ. Konkrétní pravidla služeb (bazar jen pro lidi, děti do 15 let se souhlasem rodiče) si hlídá balík služby přes kontrolu při příjmu.

**Stažení, krizové upozornění a lidský štítek** smí za instituci psát jen instituce druhu `office` nebo `department` téže instance. Zda má mít moderátor-člověk vlastní roli, je otázka pro balík 12 a zadavatele.

**Seznam jen při změně.** Minutová úloha vydá seznam jen pro instanci, která od minula přijala nějaký záznam. Prázdné seznamy každou minutu by jen přibývaly. Pokud má seznam vycházet pravidelně i prázdný (jako důkaz, že instance žije), je to jedna podmínka.

**Viditelnost neveřejných záznamů.** Server vydá neveřejný nebo šifrovaný záznam jen autorovi, členům instituce v `actingFor` a těm v `audience`. Pole `audience` ale prozrazuje, kdo si s kým píše, což docs/05-soukromi.md u šifrovaných zpráv nechce (měnící se schránky). V demu je to naoko a rentgen to musí říct (balík 07).

**Počet výměn.** Výměna je podle docs neveřejná, počet výměn veřejný. Server zatím neumí vrátit počet neveřejných záznamů cizímu čtenáři. Když to balík 06 bude potřebovat, přidám dotaz na počet.

## Rozpory

**Čas platnosti a živé změny.** „Čas platnosti záznamu je čas zařazení do seznamu“ a zároveň „druhý klient ho do dvou vteřin uvidí“. Seznam vychází jednou za minutu. Záznam je proto vidět hned po přijetí s `validFrom: null` a platnost dostane se seznamem. Revokace klíče platí od chvíle přijetí revokace serverem; nové záznamy s klíčem server od té chvíle odmítá, starší nechává.

**`createdAt` z minulosti.** Telefon má mít frontu podepsaných záznamů k odeslání i offline, takže server nepřijme jen čas vytvoření v budoucnosti (víc než 5 minut). Starý `createdAt` je jen tvrzení zařízení, rozhoduje čas přijetí a seznam.

## Zástupky místo práce jiných balíků

- **Identita v prohlížeči (balík 03).** `apps/web/src/records/client.ts` při prvním zápisu vytvoří klíč zařízení v IndexedDB a anonymní identitu s přezdívkou „Host xxxx“. Role z přepínače záznamy nepodepisují. Balík 03 nahradí funkci `currentIdentity` (a může použít `loadDeviceKey`/`saveDeviceKey` z `@beroun/records/client`).
- **Ověření (balík 03).** Potvrzení stupně (`credential`) vydává instance přes `ctx.records.signAs`. Rozhraní pro „vybral jsem si stupeň“ udělá balík 03.
- **Uznání instancí (balík 04).** Server sám nevydává `recognition` mezi Berounem a Králový Dvorem; patří do výchozího stavu ze seedu. Bez něj je občan Berouna v Králově Dvoře anonymní.
- **Reset (balík 04).** `RecordService.clearAll()` smaže záznamy, soubory i seznamy. Napojení na `pnpm reset` je na balíku 04.
- **Hlasovací lístky (balík 09).** Typ `vote` podepisuje jednorázový klíč (`selfKey`). Ověření lístku musí doplnit balík 09 kontrolou při příjmu.
- **Přepínač instancí.** Seznam instancí v klientovi (`apps/web/src/demo/instances.ts`) zůstal pevný kvůli práci offline. Server má instance v `INSTANCES` a vrací je na `/api/instances`.

## Technická rozhodnutí

- **SQLite přes `node:sqlite`.** Vestavěný modul Node (v Node 22.23 bez přepínače). Odpadá nativní modul a jeho sestavení v Dockeru. Node u něj vypisuje varování „experimental“; `pnpm start` ho potlačuje.
- **Server se sestavuje přes esbuild** do jednoho souboru `apps/server/dist/main.js`, protože `@beroun/records` je v TypeScriptu bez sestavení. Kontrolu typů dál dělá `tsc`.
- **Kanonická podoba** je JSON podle RFC 8785 omezený na datové typy lexikonů, ne DAG-CBOR jako v AT Protocolu. Převod na CBOR je možný později, otisky by se změnily.
- **Neznámá pole jsou chyba.** Lexikony AT Protocolu neznámá pole dovolují. Uzavřené objekty jsou pro demo bezpečnější; každá změna stejně jde přes balík 02.
- **S3** je otestované proti malému falešnému serveru v testech, ne proti skutečnému poskytovateli. Vyzkouší balík 15 při nasazení.
- **Soubory jsou za přístupovým kódem, ale ne za identitou.** Kdo zná otisk souboru, stáhne ho. U příloh šifrovaných zpráv má být soubor šifrovaný v klientovi.

## Co jsem neudělal a proč

- **Zmenšení fotek a videa v telefonu.** Je to práce obrazovky, která fotku nahrává (balíky 05, 06, 08). Server jen hlídá typ a velikost.
- **Skutečný server AT Protocolu, zrcadlení, svědci, šifrování obsahu zpráv:** mimo rozsah zadání.
- **Zkouška na iPhonu.** Podpis potřebuje Ed25519 ve WebCrypto. Podporu v Safari jsem neověřoval, zkoušel jsem jen v Chromiu (Playwright). Na skutečném iPhonu to musí ověřit člověk (balík 15). Klient na to má `supportsEd25519()`.

## Po spojení balíků 05 až 10 (doplnil koordinátor)

- **Jedno živé spojení na stránku.** Prohlížeč dovolí přes HTTP/1.1 jen asi šest spojení na server a dělí je mezi všechny karty. Když si každý seznam otevřel vlastní proud změn, zasekly se ostatní požadavky. `RecordsClient.subscribe` proto teď všechna odběratelská místa stránky pouští jedním proudem (s identitou podepsaným, jinak veřejným) a filtr typu, instance a veřejnosti běží v klientovi. Rozhraní `subscribe` se nezměnilo.
- Pro nasazení (balík 15): server dát za HTTP/2, pak limit spojení odpadá úplně.

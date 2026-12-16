# Poznámky k balíku 09 Rozhodování

## Změny společných míst (malé, jen přidávají)

**Balík 02, `RecordService`.** (1) `IngestContext` má nové pole `internal`: je pravda u záznamů, které píše kód serveru a nástroje (seed, `signAs`). Kontrola hlasu díky tomu pustí zástupné lístky ze seedu (`demo-lístek-…`), ale klient je podvrhnout nemůže. (2) Nová metoda `addReadFilter(typ, filtr)` a `filterReadable`. Čtení hlasů přes obecné API (`GET /api/records`, `GET /api/records/:hash`, živé změny) se jinak nedalo zastavit a zadání chce, aby pod prahem nebylo rozdělení hlasů vidět „nikde, ani v odpovědi serveru“. Filtr volá `query`, `get` a proud SSE. Rozhodnutí o vzhledu schémat jsem nezměnil, v `packages/records` je beze změn.

**Playwright.** `apps/web/playwright.config.ts` dostal tři proměnné prostředí pro testovací server (`VOTING_RESULTS_THRESHOLD=3`, `PROPOSAL_SIGNATURE_THRESHOLD=3`, `PROPOSAL_RESPONSE_SECONDS=8`), aby testy nepotřebovaly dvacet a dvě stě lidí. Ostatní balíky tím nejsou dotčené, pokud nehlasují.

## Otázky na zadavatele

**Tajnost vůči serveru není a nemůže být.** Zaslepený podpis je skutečný (RSA, RFC 9474, knihovna `@cloudflare/blindrsa-ts`, v prohlížeči i na serveru přes WebCrypto, vyzkoušeno v Chromiu). Vydavatel ale není nezávislý a hlas jde přímo na tentýž server, takže ten vidí adresu a čas obou požadavků. Rentgen to říká výslovně a nikde nepíšu, že je hlas před serverem tajný. Co by v ostrém provozu bylo navíc (dva vydavatelé, prostředník, náhodná prodleva), je jen popsané.

**Stupeň „bydlí v obci“ jako spodní hranice.** Zadání říká, že anonymní identita a návštěvník hlasovat nemůžou. Seed ale vyhlašuje dvě hlasování s `minTier: visitor` (mládežnický rozpočet, Králův Dvůr). Server proto bere nejméně `resident` vždy (`VOTING_FLOOR`), nové vyhlášení s nižším stupněm odmítne a seed nechává být. Ukázkoví lidé z Králova Dvora (stupeň návštěvník) by v seedovaném hlasování hlasovat nemohli, skuteční uživatelé ano, pokud se ověří.

**Cizí občan v regionálním hlasování.** Občan Berouna je v Králově Dvoře jen návštěvník (uznání). Oprávnění tedy dávám podle vlastního potvrzení v kterékoli obci, která v hlasování hlasuje, ne podle uznání. Hlasuje za obec, jejíž potvrzení má. Výsledek po městech se opírá o to, že lístek se razítkuje zvláštním klíčem pro každou obec voliče (viz server README). Regionální hlasování „vyhlašují členové společně“: v demu ho vyhlásí jedna instituce s oprávněním pro víc obcí.

**Kdo dluží odpověď na návrh občanů.** Návrh nemá adresáta. Dluh přiřazuji úřadu obce (instituce druhu `office`), když existuje, jinak „Radnici“ dané obce. Závazek k návrhu smí zapsat kterákoli instituce z téže obce. Návrh by měl mít adresáta ve schématu (nový nepovinný údaj), je to věc balíku 02.

**Věk 12 až 18.** Mládežnický rozpočet bere skupiny `13to15` a `15to18` z potvrzení. Dvanáctiletý spadá do `under13` a nehlasuje; skupiny v potvrzení nejdou rozlišit přesněji.

**Otázka týdne „hned po odhlasování“.** Vyložil jsem to tak, že výsledek je veřejný živě, jakmile je hlasů aspoň tolik, kolik je práh. Neomezuji ho na toho, kdo už hlasoval (server neví, kdo hlasoval, jen kdo si vzal lístek). U ostatních hlasování se výsledek ukáže po `resultsAt`, jinak po uzávěrce.

**Práh se počítá z platných hlasů, ne z účastníků.** Dokud je hlasů míň, ukazuje se jen počet vydaných lístků.

**Ztracený lístek.** Lístek žije v `localStorage` prohlížeče do odeslání hlasu. Když ho člověk smaže dřív, nový nedostane (server by jinak neodlišil ztrátu od druhého hlasu). Potvrzenka po hlasování se v seznamu hlasů najde i bez ní, ale ztratí se označení „tvůj hlas“.

**Podpis vlastního návrhu.** Autor ho nepodepisuje, počítá se jen podpora ostatních.

**Pracoviště.** Jednoduchá obrazovka v aplikaci (`/app/rozhodovani/pracoviste`) pro člena instituce, protože balík 07 není ve vlákně. Zrychlený čas pro předvedení jsou předvolby „za 5 vteřin, za 20 vteřin, za minutu“ u uzávěrky a „10 vteřin po uzávěrce“ u termínu odpovědi. Lhůtu na odpověď u návrhů zrychlí `PROPOSAL_RESPONSE_SECONDS`.

## Rozpory

**Seznam hlasů je veřejný, výsledek pod prahem ne.** Hlasy jsou podle schématu veřejné záznamy a seznam hlasů by je prozradil. Řeším to tak, že server hlasy nevydá, dokud se smí zveřejnit výsledek (čtecí filtr výše). Z veřejného seznamu se tak teprve po prahu stane seznam hlasů ke stažení.

**Seed a zástupné lístky.** Hlasy ze seedu nemají lístek s razítkem, takže je nikdo nepřepočítá podpisem. Přepočet je započítá a výslovně označí („zástupný lístek“). Pokud má zadavatel chtít seed s opravdovými lístky, musel by je seed vydávat přes vydavatele (klíče vydavatele jsou v databázi serveru, ne v seedu).

## Zástupky a co jsem neudělal

- **Druhý vydavatel, prostředník, náhodná prodleva.** Mimo rozsah, jen popsané v rentgenu.
- **Hlasování v Králově Dvoře po „seed“ postavách.** Postavy z přepínače jsou nové identity, ve vlastním seedovaném hlasování nehlasovaly.
- **Zkouška na iPhonu a Androidu.** Zaslepený podpis jsem zkoušel jen v Chromiu (Playwright). Safari má WebCrypto pro RSA-PSS, ale knihovna a Ed25519 (viz poznámky 02) se na iPhonu musí vyzkoušet.
- **Displej.** Neupravoval jsem plochu displeje (balík 14). Exportuji `LiveParticipants` a `WeeklyQuestionCard` (`features/voting/exports.ts`).
- **Dluhy na stránce instituce.** Exportuji `InstitutionDebts`; do obrazovky instituce z balíku 03 jsem nesahal.

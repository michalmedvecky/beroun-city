# Import obsahu webu města a otevřených dat

Nástroj, který **jednorázově** převezme obsah webu města a otevřená data do složky `data/`. Převzatý obsah **v gitu není a být nesmí**: složka `data/` je v `.gitignore` a `pnpm check:data` (běží i v CI) selže, kdyby se tam dostal. V gitu je jen tento nástroj.

> **Stav ověření.** Nástroj vznikl v prostředí, ze kterého nebyl zdroj dosažitelný. Každý parser je vyzkoušený jen na malých vlastních vzorech v testech (`src/*.test.ts`), **žádný nebyl spuštěn proti živému zdroji**. Než se na výsledek někdo spolehne, musí import jednou spustit člověk na počítači s přístupem k internetu a prohlédnout výsledné soubory v `data/`. U každého zdroje níže je napsáno, co z formátu je ověřené a co jen předpokládané.

## Jak ho spustit

```sh
pnpm import:data                      # všechny zdroje, jeden po druhém
pnpm import:data news museum places   # jen vybrané
pnpm import:data pages --max 10       # nejvýš deset stránek
pnpm import:data pages --urls moje.txt  # adresy ze souboru (jedna na řádek)
pnpm import:data addresses --ruian-file ruian-beroun.csv.zip
pnpm import:data --files-only         # jen soubory v data/, bez zápisu záznamů
```

(Příkaz se jmenuje `import:data`, protože `pnpm import` je zabudovaný příkaz pnpm.)

Zdroje: `news`, `calendar`, `pages`, `resolutions`, `board`, `museum`, `transport`, `live`, `addresses`, `places`, `contracts`. Každý zdroj, který nejde (chybí klíč, web je nedostupný, robots.txt zakazuje), se přeskočí nebo ohlásí chybu a import jde dál. Na konci je shrnutí a návratový kód 1, když něco selhalo.

Po načtení souborů importér zapíše záznamy do databáze podle `DATA_DIR` a `DATABASE_FILE` (výchozí `data/records.sqlite`), podepsané klíčem konektoru. Z `pnpm reset` se převzatý obsah ze souborů zapisuje znovu.

**Opakování je bezpečné.** Soubory v `data/` se slučují podle adresy zdroje. Při zápisu záznamů se položka, která už je a má stejný obsah, přeskočí; změněná se nahradí (starý záznam se stáhne). Nevznikají duplicity.

## Pravidla web města

Platí pro `news`, `calendar`, `pages`, `resolutions`, `board`:

- **Robots.txt.** Importér ho přečte jako první a řídí se jím. Nejde-li přečíst, importér z webu nic nebere (selže „na zavřeno“). `Crawl-delay` z něj zvedne rozestup, když je delší než tři vteřiny.
- **Jedna stránka po druhé, rozestup nejméně tři vteřiny, žádný souběh.** Všechny požadavky na web města (včetně robots.txt, RSS a sitemapy) jdou frontou, která mezi koncem jednoho a začátkem dalšího čeká aspoň tři vteřiny. Test to hlídá (`import.test.ts`).
- **Prohlížeč jako návštěvník.** Stránky otevírá Chromium (to nainstalované u Playwrightu; cesta v `PLAYWRIGHT_CHROMIUM_EXECUTABLE`). Obrázky, písma, média a cizí servery se nenačítají, takže na server města jde jen stránka a její skripty a styly.
- **Jen pro uzavřené demo.** Web města nemá podmínky užití, převzetí textu vyžaduje souhlas města ([průzkum](../../docs/pruzkum/verejna-data.md), kap. 4). Do pilotu je potřeba dohoda.
- **Každá položka nese adresu zdroje a čas převzetí** (`source.url`, `source.fetchedAt`).
- **Jména lidí tam nepatří.** Z úřední desky a usnesení se bere jen název dokumentu, datum a odkaz, žádný text. Název, který vypadá, že obsahuje jméno (titul, jméno a příjmení, „paní X“), se nahradí obecným („Dokument úřední desky“). Na stránkách s kontakty se jména, tituly a osobní e-maily přepisují na „[jméno vynecháno]“. Je to heuristika (`src/names.ts`), která raději smaže víc. **Před prezentací si výsledné soubory v `data/import/` přečti.**

## Zdroje

| Zdroj | Co se bere | Licence a podmínky | Co je ověřené |
|---|---|---|---|
| **`news`**: RSS webu města `https://www.mesto-beroun.cz/api/rss/` | titulek, perex, datum, odkaz (ne plný text) | žádná licence ani podmínky, jen tiráž; legálně jen tyto údaje, plný text po souhlasu města | Adresa a RSS 2.0 jsou z průzkumu (kolo 2) ověřené, parser jen na vzoru |
| **`calendar`**: kalendář akcí webu města | titulek, začátek a konec, místo, odkaz | jako výše | Že kalendář existuje a je čitelný jen jako HTML, je z průzkumu; **adresa (výchozí `…/kalendar-akci/`) a značky stránky jsou předpoklad**, přepiš v `IMPORT_CALENDAR_URL`. Parser čte JSON-LD `Event` nebo `<time datetime>` v kartách |
| **`pages`**: ostatní veřejné stránky (odbory a kontakty, životní situace, formuláře, turistické informace) | nadpis a čitelný text, jména přepsaná | jako výše | Adresy se berou ze sitemapy (`IMPORT_PAGE_INCLUDE`, výchozí `/mesto-a-urad/`); druh stránky se hádá z adresy (`kindForUrl`). **Průzkum říká, že `/pro-turisty/` a `/organizace/` robots.txt zakazuje, tak je importér nevezme**, ač zadání o nich mluví. Vyřeší jen dohoda s městem |
| **`resolutions`**: usnesení rady a zastupitelstva | název, datum, odkaz na PDF; PDF se nestahuje | jako výše; stránku s usneseními robots.txt podle průzkumu nezakazuje | Adresa je z průzkumu (kap. 8). **Značky seznamu a stránkování jsou předpoklad** (hledá odkazy na PDF a odkaz „další“) |
| **`board`**: úřední deska | název, datum, odkaz | jako výše | **Adresa není známá, nastav `IMPORT_BOARD_URL`.** Podle průzkumu úřední desku robots.txt zakazuje, takže importér ji nevezme, dokud se město nedohodne. V demu jsou na jejím místě označené zástupky |
| **`museum`**: Muzeum Českého krasu | akce z iCal kalendáře; když se iCal nenajde, novinky z RSS | licence neuvedena; kalendář je veřejný | RSS `http://muzeum-beroun.cz/?feed=rss2` a existence iCal v patičce jsou z průzkumu. **Adresu iCal importér hledá na úvodní stránce muzea, přesná adresa není ověřená**, případně nastav `MUSEUM_ICAL_URL` |
| **`transport`**: PID, jízdní řády | zastávky okolí Berouna, linky přes ně, odjezdy, kalendář provozu | **CC BY 4.0**, uvést autora (PID) a změny; data jsou „preview“ bez záruky | Adresa `https://data.pid.cz/PID_GTFS.zip` a licence jsou z průzkumu ověřené. **Že soubor obsahuje berounské zastávky a linky (861, 862, 380, …), průzkum neověřil** |
| **`live`**: Golemio, živé odjezdy | snímek odjezdů a zpoždění pro zvolené zastávky | podmínky a limity Golemio průzkum nenašel; bezplatný klíč; dotazů málo | Potřebuje `GOLEMIO_API_KEY`, bez něj se přeskočí. **Cesta a tvar odpovědi jsou odhad** (průzkum potvrdil jen tvar adresy, klíč a parametr `aswIds`). Zpoždění vlaků Správy železnic otevřená nejsou, jen to, co má PID |
| **`addresses`**: RÚIAN (ČÚZK) | adresní místa města: ulice, čísla, PSČ, poloha | **CC BY 4.0**, uvést „ČÚZK“ | Licence je z průzkumu ověřená. **Název sloupců a adresa souboru nejsou ověřené**: předej stažený soubor přes `--ruian-file` nebo `RUIAN_CSV_URL`. Převod S-JTSK na WGS 84 je ověřený na příkladu z návodu EPSG (test), a když adresa vyjde mimo okolí města, import se zastaví |
| **`places`**: OpenStreetMap | body zájmu, hřiště, lavičky, parkoviště, nabíječky, turistické a cyklotrasy v okrese | **ODbL**, uvést „© přispěvatelé OpenStreetMap“; odvozená data jen pod ODbL | Licence a relace okresu (442335) jsou z průzkumu. Veřejný Overpass je jen na lehké, jednorázové použití: pět dotazů s pauzou pěti vteřin; pro víc nastav `OVERPASS_URL`. **Dotazy nebyly spuštěny** |
| **`contracts`**: Hlídač státu, smlouvy města | předmět, hodnota, protistrana, datum | **CC BY 4.0**; držitel klíče uvádí zdroj **u každé položky**, jinak smluvní pokuta | Podmínky jsou z průzkumu ověřené. **Tvar API je odhad.** Položka bez vlastního odkazu se vynechá (bez výjimky), stejně smlouvy s fyzickou osobou. Potřebuje `HLIDAC_API_KEY`. Jméno zdroje a odkaz nesou i samotné záznamy |

Co průzkum označil jako neověřené, je v tabulce vyznačené tučně. Je to vždy předpoklad, který je potřeba při prvním ostrém běhu zkontrolovat.

## Kde co leží

```
data/import/news.json, calendar.json, pages.json, resolutions.json, board.json, museum.json
data/open/transport.json, addresses.json, live-departures.json, places.json, contracts.json
```

Každý soubor začíná značkou `_importedContent` (podle ní `pnpm check:data` pozná převzatý obsah v gitu). Server čte adresy a jízdní řády přes `/api/opendata/…`, ostatní je v záznamech (`/api/records?type=city.beroun.content.imported`, `…community.event`, `…geo.place`).

## Neudělané a omezené

- Plný text aktualit, obrázky a fotografie z webu města se nebere (jen s dohodou).
- Úřední deska a stránky `/organizace/`, `/pro-turisty/` se bez dohody s městem nečtou.
- Turistická místa okresu jsou věc balíku 11.

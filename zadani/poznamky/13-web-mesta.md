# Poznámky k balíku 13 Web města

## Co nebylo vidět naostro

Web jsem nikdy neviděl se skutečným obsahem města. Import nebyl spuštěn (sandbox blokuje zdroje), takže vývoj a snímky běžely nad smyšlenými zástupkami ze seedu a nad vlastními smyšlenými daty v testech (několik set položek, aby se vyzkoušela velikost skutečného importu). Skutečné tvary textů (kontakty, úřední hodiny, životní situace) jsou předpoklad. Před prezentací je potřeba web prohlédnout s výsledkem `pnpm import:data`.

## Rozhodnutí a volby

- **Hledání** je index v prohlížeči. Staví se z už načtených záznamů (převzatý obsah, akce, veřejné dotazy, odbory a pevné stránky webu), takže žádný další náklad na server a odpověď trvá zlomek milisekundy. Snese překlepy (editační vzdálenost, výměna písmen), chybějící diakritiku a české koncovky (krátký kmen). Odpověď po 60 ms od posledního písmene; test měří do 200 ms. Server endpoint jsem nepřidal, nebylo třeba. Při desítkách tisíc položek by se vyplatil serverový index.
- **Načítání:** web čte `city.beroun.content.imported`, `community.event` a `office.question` instance Beroun po stránkách po 200 (nejvýš 15 stránek) a drží je v paměti stránky. Vlastní kopii nedělá. Instanci Králův Dvůr web neukazuje (převzatý obsah je jen z města Beroun).
- **Úřední deska** ukazuje jen název, datum a odkaz; `summary` a `text` se u druhu `board` a `resolution` nikdy nevykreslují.
- **Životní situace:** záznam nese jen název, perex a text. Rubriky „co potřebuješ“, „kolik to stojí“, „formulář“ a „kam jít“ web hádá z vět textu (slova typu doklad, Kč, poplatek) a ze souvisejících formulářů a kontaktů podle názvu. Je to heuristika, rentgen to říká. Chtělo by to strukturovaný záznam od balíku 04 nebo 02.
- **Smlouvy z Hlídače státu:** hodnota a protistrana se čtou z `summary` podle vzoru, který píše importér (`Hodnota bez DPH: … Kč. Protistrana: …`). Položka bez vlastního odkazu se nezobrazí. Zdroj a licence jsou u každé položky.
- **Akce určené jedné ulici** (`audience`, například svoz odpadu) veřejný web neukazuje.
- **QR kód** na velké obrazovce (od 1100 px) vede na adresu aplikace bez přístupového kódu. Kód do QR dávat nelze, byl by vidět na plátně.

## Otázky na zadavatele

1. Má web ukazovat i Králův Dvůr? Teď ne.
2. Tlačítko „zeptat se“ u odboru vede na `/app/urad/zeptej-se?odbor=<id>`. Obrazovka balíku 07 parametr `odbor` zatím nečte, odbor je potřeba vybrat ručně. Navrhuji, aby ho balík 07 doplnil.
3. `/app/medved?q=…` patří balíku 12 (v době psaní se staví). Web jen odkazuje.
4. Fotografie s volnou licencí: rozhraní Wikimedia Commons bylo při vývoji zahlcené (odpovídalo „příliš mnoho požadavků“), licence jsem tedy nemohl ověřit. Úvod proto používá nakreslenou ilustraci města z barev motivu, žádnou fotku. Až se licence ověří, patří fotka s autorem a licencí do úvodní plochy.
5. Sportoviště mezi organizacemi města: seed je nemá (jen knihovna, muzeum, MKC a škola). Ukáže se to, co je mezi institucemi.
6. Zjištění u balíku 08: odkaz v krizovém pruhu (`features/today/alerts.tsx`) má `role="alert"` na odkazu a automatický nástroj (axe) hlásí `link-name`. Test přístupnosti webu ten pruh proto vynechává.
7. Kontrola přístupnosti: `@axe-core/playwright` jsem přidal jako vývojovou závislost `apps/web` (mění `pnpm-lock.yaml`).

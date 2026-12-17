# Smyšlený svět, seed a reset

```sh
pnpm seed    # naplní prázdnou databázi
pnpm reset   # vrátí databázi a soubory do výchozího stavu a naplní znovu
```

Během prezentace se resetuje z běžícího serveru tlačítkem v `/displej/ovladani` (balík 14): server volá tentýž `resetDemo` ve vlastním procesu, takže při něm běží i kontroly všech funkcí (ingest hooky) a připojené telefony se samy vrátí na začátek.

Funguje i bez jakéhokoli převzatého obsahu. Příkazy otevírají databázi z `DATA_DIR` a `DATABASE_FILE` (výchozí `data/records.sqlite`) ve vlastním procesu. Server při tom radši zastav, nebo ho po resetu restartuj: živé změny ostatním prohlížečům z jiného procesu nedojdou.

## Co vznikne

- **80 smyšlených lidí** (62 v Berouně, 18 v Králově Dvoře), všech stupňů a věku, s identitou, potvrzením stupně od instance, dětmi se zákonným zástupcem, členstvím a kámošstvím (zapisují oba, s podepsaným kódem). Sedm z nich jsou postavy pro přepínač rolí (`persona`: `teenager`, `parent`, `senior`, `tourist`, `clerk`, `coach`, `business`).
- **22 institucí**: Městský úřad a šest odborů, knihovna, muzeum, MKC (skutečné názvy, smyšlení členové), škola, tři spolky a pět podniků (úplně smyšlené a řečené v popisu), v Králově Dvoře úřad, spolek a hospoda.
- **Vzájemné uznání** Berouna a Králova Dvora (`recognition`): občan Berouna je v Králově Dvoře návštěvník a obráceně.
- **Obsah** pro každou službu, na kterou existuje typ záznamu: příspěvky, příběhy, reakce, recepty, štítek moderátora s odvoláním, nabídky (půjčím, daruju, prodám, hledám, spolujízda, parkování, nabíjení), výměny, rezervace a povolenky, soukromé zprávy, veřejné dotazy s odpověďmi, případy, hlášení závad se stavem, krizová upozornění, akce včetně vymyšleného svozu odpadu po ulicích, účast („jdu taky“ neveřejně pro kámoše), spolky, přihlášky do spolků a dítěte do oddílu, Berounské hodiny (nabídky práce, přihlášky, potvrzené hodiny, jedna výměna za odměnu), výzvy a odznaky (vydává je instituce pořadatele), hlasování (otázka týdne, participativní a mládežnický rozpočet, hlasy bez vazby na člověka), návrhy občanů s podpisy, „co s tím uděláme“ (a jedno chybějící, tedy dluh).
- **Zástupky obsahu webu města** pro druhy, které v `data/` nejsou, výslovně označené „smyšlená ukázka“, s adresou na `example.org`.
- **Ilustrace** pro obrázkový vzhled kreslí seed sám (PNG), žádné fotografie.

## Pravidla

- **Smyšlení lidé nemají podobnost se skutečnými.** Příjmení jsou vymyšlená („Vzorková“, „Zástupný“), `realName` vždy končí „(smyšlená postava)“. Test prohání všechny texty heuristikou na jména lidí.
- **Označení smyšleného.** Všechno, co napsal člověk, napsal smyšlený člověk. Seznam je v `data/seed/manifest.json` a na `GET /api/demo/seed` (identity, instituce, které jsou smyšlené celé, postavy). Skutečné instituce (úřad, knihovna, muzeum) mají smyšlené členy. Co je vymyšleno uvnitř skutečného jména (uzavírka, svoz, odstávka), říká text záznamu.
- **Časy jsou vztažené k okamžiku resetu** (`service.now()`): zítřejší akce je zítra, hlasování běží, příběhy mizí za dnem. Test spouští seed ve dvou různých dnech.
- **Opakovatelnost.** Klíče lidí se odvozují ze slugu (`personSeed`), instituce se zakládají k pevnému datu, takže ID identit i institucí jsou po každém resetu stejná (pro stejné klíče instance). Seed sám je deterministický, liší se jen časy.
- **Klíče smyšlených lidí jsou veřejné.** Kdo má kód, může podepsat jako postava. U postav pro přepínač rolí je seed klíče v manifestu. V ostrém provozu by to byla chyba, v demu rentgen říká, že jde o naoko.
- **Reset nechá `data/import` a `data/open` být** a převzatý obsah ze souborů znovu zapíše. Maže jen databázi, soubory v úložišti, `data/checkpoints` a `data/seed`.

## Jak čtou data ostatní balíky

- Smyšlený svět a převzatý obsah jsou **obyčejné záznamy**: `GET /api/records?type=…` nebo `useLiveRecords`. Převzatý obsah: `city.beroun.content.imported` (`kind`: `news`, `page`, `lifeSituation`, `form`, `contact`, `board`, `resolution`, `openData`), akce `…community.event`, místa `…geo.place`.
- Instituce hledej podle názvu (`city.beroun.org.institution`) nebo v manifestu `GET /api/demo/seed`, kde jsou i identity a klíče postav.
- Adresy: `GET /api/opendata/addresses?q=plzen`. Jízdní řády: `GET /api/opendata/transport?stop=Beroun`. Živé odjezdy: `GET /api/opendata/live-departures`. Bez importu vrací 404 s českou zprávou.
- Svoz odpadu po ulicích je událost se `audience` ve tvaru `ulice:Plzeňská`.

## Fotky

Příspěvky a nabídky smyšleného světa mají skutečné fotografie Berouna a okolí z Wikimedia Commons (stejné, jaké ukazuje průvodce). Seed si jich při prvním běhu stáhne dvanáct do `$DATA_DIR/photos`, do gitu nepatří. Autor a licence jsou v popisu obrázku a aplikace je ukazuje pod fotkou. Bez sítě nebo s `SEED_PHOTOS=false` zůstanou kreslené výplně.

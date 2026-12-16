# Poznámky k balíku 04: Data a import

Otázky, rozpory a zástupky. Rozhodnutí v `docs/` jsem neměnil, držel jsem se textu.

## Co nebylo spuštěno naostro

Sandbox, ve kterém balík vznikal, blokuje skoro všechny cizí servery. Každý zdroj jsem zkusil jednou (www.mesto-beroun.cz, data.pid.cz, api.golemio.cz, overpass-api.de, www.cuzk.gov.cz, api.hlidacstatu.cz vrátily 403 od proxy, muzeum-beroun.cz se nepřeložilo). Nic jsem neobcházel.

**Žádný dovozce nebyl spuštěn proti živému zdroji.** Všechny jsou ověřené jen na vlastních malých vzorcích v testech. Než se na výstup někdo spolehne, musí je člověk pustit z běžné sítě (`pnpm import:data`) a výsledek zkontrolovat. Předpoklady, které jsem nemohl ověřit:

- adresa kalendáře akcí (`…/kalendar-akci/`) a struktura jeho HTML,
- seznam usnesení a dokumentů: značky seznamu a stránkování,
- nalezení iCal u muzea,
- obsah a názvy souborů v GTFS od PID,
- cesta a tvar odpovědi Golemia,
- tvar odpovědi API Hlídače státu,
- názvy sloupců, adresa a kódování souboru RÚIAN,
- dotazy na Overpass.

Otevírání stránek prohlížečem jsem ověřil jen proti místní stránce.

## Rozpory a otázky k rozhodnutí

1. **Zadání × robots.txt a rešerše.** Zadání počítá s importem organizací, turistických informací a úřední desky. Rešerše v `docs/` říká, že u některých částí webu města strojově vůbec ne, a robots.txt může číst zakázat. Dovozce robots.txt dodržuje a při nejistotě nestahuje (fail-closed). Je potřeba dohoda s městem.
2. **Plný text × „jen titulek, perex, datum, odkaz“.** Rešerše říká, že plný text právně až po souhlasu. Importér ukládá do `data/` víc, ale jen pro lokální demo a nikdy do gitu. Zveřejnění importovaného obsahu je mimo rozsah a patří zadavateli.
3. **Názvy odborů** jsou věrohodné, ale neověřené.
4. **Smyšlené firmy a kluby.** `docs/06-sluzby.md` mluví o skutečných názvech. Zástupky ale musí být jasně smyšlené, takže firmy, kluby, škola, hospoda a zahrádkáři mají vymyšlená jména. Skutečně pojmenovaný je úřad, odbory, knihovna, muzeum, MKC a úřad Králova Dvora.
5. **Označení smyšlenosti není ve schématu.** Používám dodatek „(smyšlená postava)“ v `realName`, soubor `data/seed/manifest.json` a endpoint `GET /api/demo/seed`. Navrhuji balíku 02 pole ve schématu.
6. **Peněženka nemá typ záznamu**, proto se neplní.
7. **Svoz odpadu** je vymyšlený a používá konvenci `audience: ulice:<ulice>`.
8. **Podpisy návrhů.** 200 podpisů pod jedním návrhem nejde dosáhnout (smyšlených lidí je 80, v jednom návrhu nejvýš kolem 28).
9. **Klíče smyšlených lidí jsou veřejné** (odvozené z pevného textu). Je to záměr, ale nesmí se použít u ostrých klíčů. Manifest obsahuje zárodky postav (persón).
10. **Hlasovací lístek je naoko** (`demo-lístek-…`). Skutečné ověření patří balíku 09.
11. **Seed a reset běží v samostatném procesu**, takže otevřeným klientům neposílají živé změny (SSE). Tlačítko resetu (balík 14) by volalo `resetDemo(service)` uvnitř serveru.
12. **Zdroje mimo seznam balíku 04** (ARES, MŠMT, NRPZS, SÚKL, spolky, Monitor, OpenChargeMap, MPO) jsem neimplementoval.
13. **Úřední deska jako otevřená data (NKOD)** jsem nenašel. Bere se jen titulek, datum a odkaz a jména se mažou heuristikou (`names.ts`). Heuristika není záruka, výstup je potřeba prohlédnout.
14. **User-Agent** je neutrální (`IMPORT_USER_AGENT`), nevydává se za prohlížeč. Má se doplnit kontakt.

## Zástupky

- Převzatý obsah, který chybí, nahrazují smyšlené zástupky (typ `imported`, odkaz na example.org, jasně označené). Po skutečném importu je nahradí skutečné záznamy.
- Aktuální odjezdy: `GET /api/opendata/live-departures` bez klíče Golemia vrací 404 s českou zprávou.

## Po sloučení s balíkem 03 (doplnil koordinátor)

- Postavy z přepínače rolí zakládají instituce podle názvu. Názvy v `apps/server/src/features/identity/personas.ts` jsou srovnané se seedem (Odbor dopravy, SK Pokusný Beroun, Pekárna U Smyšleného Rohlíku), aby nevznikaly dvojníci.
- **Otevřené pro balík 14:** postava z přepínače je v každém prohlížeči nová identita s vlastním klíčem. Smyšlené postavy ze seedu (s kámoši a historií) jsou jiné identity. Nově příchozí postava proto vidí veřejný obsah, ale nemá kámoše ani vlastní historii. Balík 14 má při dotažení celku rozhodnout, jak ji zabydlet (například automatické kámošství se smyšlenými postavami téže role).

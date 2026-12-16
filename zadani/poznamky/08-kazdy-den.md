# Poznámky k balíku 08: Každý den

## Změny schémat balíku 02 (jen přidávají)

Nový soubor `packages/records/src/types/wallet.ts` a tři typy v registru, `TYPES.md` je přegenerovaný. Žádný existující typ se nezměnil.

- `city.beroun.wallet.parkingTicket` (parkovací lístek): zóna, SPZ, od kdy do kdy, cena, volitelně odkaz na prodloužený lístek. Neveřejný, od stupně návštěvník. Server odmítne lístek, který končí před začátkem nebo trvá víc než 24 hodin.
- `city.beroun.wallet.feePayment` (zaplacený poplatek): pes nebo odpad, období, částka. Neveřejný, od stupně „bydlí v Berouně“.
- `city.beroun.wallet.card` (průkazka): knihovna nebo vstup, název, číslo. Neveřejný, od stupně „bydlí v Berouně“.

Zadání říká, že průkazky a poplatky jsou od „bydlí v Berouně“ a parkování od návštěvníka. Tak je to i v `minTier`. Zůstatek není záznam: počítá se jako vymyšlený počáteční kredit minus součet záznamů.

## Otázky na zadavatele

- **Kde je „nastavení identity“ pro Moji ulici.** Zadání chce ulici „v zařízení a v nastavení identity“. Pro nastavení identity žádný typ záznamu není, ulice je proto jen v zařízení (localStorage, zvlášť pro každou roli z přepínače). Po výměně telefonu se nepřenese. Pokud se má přenášet, je potřeba soukromý typ „nastavení“ od balíku 02.
- **Uzavírky.** Seed (balík 04) vydává uzavírky a odstávky jako krizová upozornění úrovně informace s ulicí v `area`. Přehled je k ulici přiřazuje hledáním názvu ulice v oblasti, názvu a textu. Skutečný druh záznamu pro uzavírky neexistuje.
- **Svoz odpadu** je událost s `audience: ulice:<ulice>` (konvence balíku 04). Přehled ji čte tak.
- **Kdo smí vydat krizové upozornění.** Server (balík 02) to pouští jen členům instituce druhu `office` nebo `department`. Tak to formulář i testy berou: „role města“ je člen úřadu nebo odboru. Člen spolku nebo podniku ho vydat nemůže (test na serveru).
- **Stav závady vydává „člen instituce“** (schéma říká jen to). Pracoviště bere první instituci, kde je člověk členem nebo správcem. Člověk ve více institucích si instituci vybrat nemůže.
- **Termíny poplatků a ceny parkování jsou vymyšlené** (konec měsíce, tři zóny). Žádný zdroj pro ně není.
- **Ranní push je obecný.** Ulice nikdy neopouští zařízení, proto server posílá všem stejný text „ranní přehled je hotový“.

## Zástupky

- **Fronta úředníka z balíku 07.** V základu ještě není. Závady mají vlastní jednoduchý seznam „Pracoviště“ (`features/defects/DefectsScreen.tsx`, komponenta `Workplace`) a formulář stavu v detailu závady (`DefectSheet`). **Místo zapojení:** až bude `/app/urad/pracoviste` hotové, stačí tam zobrazit nevyřešené závady (`useDefects()` z `features/defects/data.ts`, filtr `state !== 'resolved'`) a po klepnutí otevřít `DefectSheet`; stavy se zapisují jako `defectStatus` s `actingFor`.
- **Displej (balík 14).** Přes celou plochu se krizové upozornění ukazuje komponentou `AlertTakeover` (jedna řádka v `DisplaySurface.tsx`). Veřejnou mapu závad na displeji nemám, balík 14 si může vzít `MapView` a `useDefects()`.
- **Otázka týdne** odkazuje na funkci s id `voting` (balík 09), když je v registru; jinak na rozcestí. Stejně „Vítej v Berouně“ odkazuje na funkce s id `clubs`, `feed`, `posts`, `market`, když existují. Lékaře a školy zatím nikdo nemá, krok odkazuje na rozcestí.

## Co nebylo vyzkoušeno naostro

- **Dlaždice OpenStreetMap.** Sandbox nedosáhne na dlaždicový server. Mapa se zkoušela jen bez dlaždic (MapLibre GL s prázdným pozadím a piny; bez WebGL plochá mapa). Načtení skutečných dlaždic ani to, že CSP s adresou z `MAP_TILE_URL` skutečně pustí dlaždice, nikdo neviděl. CSP je ověřené testem na serveru (hlavička obsahuje hostitele dlaždic).
- **Web push.** Odeslání (knihovna `web-push` s klíči VAPID), přihlášky i obsluha v service workeru (`public/push-sw.js`) jsou napsané podle standardu a server je testovaný se zástupným odesílačem. Do skutečného telefonu se nic nedoručilo. Na iPhonu to jde jen u aplikace přidané na plochu. Ruční zkouška na iPhonu a Androidu zůstává.
- **Jízdní řády a adresy.** Bez importu z balíku 04 soubory v `data/open` nejsou. Přehled to řekne a ulice nabídne z ukázkového seznamu. Výpočet odjezdů je ověřený jednotkovými testy a syntetickým vzorkem. Se skutečným GTFS od PID se nezkoušel. Živá zpoždění (Golemio) se zobrazí, jen když soubor `live-departures` existuje, tvar odpovědi jsem převzal z kódu balíku 04.

## Technická rozhodnutí

- **Sdílený proud živých změn.** Prohlížeč drží k jednomu serveru jen asi šest spojení a každý `useLiveRecords` otevírá vlastní proud, takže obrazovka s několika seznamy zablokovala ostatní dotazy. Seznamy balíku 08 proto sdílejí jeden veřejný a jeden neveřejný proud na instanci (`features/today/live.ts`). Ostatní balíky stejný problém mít mohou.
- **Přihlášky k push upozorněním nejsou záznamy.** Jsou to adresy push služby konkrétního prohlížeče, ne obsah uživatele. Leží v souboru `push-subscriptions.json` ve složce dat serveru.
- **Knihovny.** `maplibre-gl` 6.22.0 (klient, načítá se líně jen na obrazovkách s mapou) a `web-push` 4.0.0 (server, ESM bez typů, malá deklarace typů v `apps/server/src/types/web-push.d.ts`).

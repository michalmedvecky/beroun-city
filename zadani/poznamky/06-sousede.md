# Poznámky k balíku 06 Sousedé

## Změny schémat balíku 02 (jen přidávají)

V `packages/records` jsem přidal: u nabídky volitelná pole `charger` (pravidla sdílené nabíječky: kdo smí, cena za kWh v haléřích; bez něj je nabíjení kamarádské) a `series` (první nabídka řady, aby prodloužení o 30 dní nebylo nová nabídka bez návaznosti a kód na stání zůstal platný); u výměny volitelné `thanks`; nové typy `usage` (průběh nabíjení) a `marketReport` (nahlášení nabídky) v novém souboru `types/market.ts`. TYPES.md je přegenerovaný. Po sloučení s ostatními balíky, které taky mění `services.ts` a TYPES.md, stačí spustit `pnpm --filter @beroun/records overview`.
Do `apps/server/src/records/service.ts` přibylo v kontextu ingest hooku pole `internal` (zápis ze serveru nebo nástroje), aby seed a reset nenarážely na pravidla služeb.

## Otázky na zadavatele

**Co je „reagovat“.** Vyložil jsem podle tabulky stupňů: návštěvník smí psát nabídky a reagovat (rezervace, potvrzení výměny) jen na parkování a nabíjení, ostatní reakce jsou od stupně „bydlí v Berouně“. Server to vynucuje u rezervace a výměny. „Napsat“ (balík 07) vynutit neumím, tlačítko je v aplikaci jen zablokované.

**Děti do 15 let.** Server odmítne rezervaci a výměnu, když dítě (věková skupina under13 nebo 13to15 u kterékoli instance) nemá od rodiče `allowOfferReactions`. Nabídky psát dítě smí; pokud ne, je to jedna podmínka v hooku. Persona Teenager je 15 až 18, takže v prohlížeči se to nedá vyzkoušet, jen v testech serveru.

**Podniky.** Nabídka podniku je nabídka s `actingFor` a druhem „prodám“ (tak ji píše i seed). Bazar ukazuje jen nabídky bez `actingFor`, záložka Podniky jen s ním. Server odmítne `actingFor` u jiné instituce než podnik a u jiného druhu než „prodám“.

**Rezervace potvrzuje telefon majitele.** Povolenku smí podepsat jen majitel, server to nemůže udělat za něj. Telefon ji vydá sám, jen když je otevřená aplikace Sousedé; jinak ji může majitel vydat ručně na detailu. Odmítnutí rezervace nemá záznam, řidič se o něm dozví jen tím, že povolenka nepřijde (pravidla server zkontroluje už při rezervaci).

**Přesné místo jen pro kámoše.** Pro `friends` a `onRequest` zůstává přesné místo v prohlížeči autora a odchází jen jako karta do konverzace („šifrování pro kámoše“ je naoko). Veřejná je jen volba `everyone`.

**Počet výměn.** Server počítá výměny z neveřejných záznamů a vydává jen počty (`GET /api/market/stats?ids=`). Výměna se počítá, když ji napsali oba.

**Nahlášení.** Chyběl typ záznamu, přidal jsem `marketReport` (neveřejný, čte ho jen autor). Pohled moderátora patří balíkům 05 a 12.

## Zástupky

- **Konverzace (balík 07).** `apps/web/src/features/market/conversation.ts`: rozhraní `ConversationBridge` (`openConversationAbout(subject, ctx)`, `insertCard(subject, card, ctx)`) a `stubBridge`, který karty (QR platba, přesné místo) jen uloží v prohlížeči a ukáže na zástupné obrazovce. Napojení: balík 07 jednou zavolá `setConversationBridge({ integrated: true, openConversationAbout, insertCard })`.
- **Mapa.** Místo MapLibre je prostý plán čtverců 300 × 300 m bez podkladu: podklad z OpenStreetMap by potřeboval úpravu CSP a cizí server. Až bude společná mapa (průvodce), jde nahradit `OfferMap.tsx`.
- **Virtuální nabíječka** podepisuje klíčem majitele (skutečná by měla vlastní klíč).
- **Neveřejné záznamy** jsou `private`, ne šifrované.

## Co jsem neudělal a proč

- Zkouška kamery a QR mezi telefony (jen vložení kódu textem a odkazem).
- Oznámení do telefonu při zavřené aplikaci (odběry hlídají, jen když je aplikace otevřená).
- Moderátorský pohled na nahlášení; slevy podniků jsou naoko.
- Sousedé nejsou ve spodní liště (`nav`), je jich jen čtyři místa; jsou na rozcestí aplikace.

## Technická poznámka

Všechny seznamy sdílejí jeden živý proud na identitu (`data.ts`). Prohlížeč přes HTTP/1.1 drží k jednomu serveru jen asi šest spojení a každý proud jedno, samostatné proudy seznamů ostatní dotazy zablokovaly.

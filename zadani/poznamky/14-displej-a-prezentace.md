# Poznámky k balíku 14 Displej a prezentace

## Změny ve sdílených věcech

- **Schéma (nejmenší přidávací změna):** do `AGENT_ROLES` v `packages/records/src/ids.ts` přibyla role `operator` (popisek „provozovatel“). Pověření provozovatele je obyčejné `identity.delegation` pro agenta `operator`, odebrání je `retraction` instance s `subject` = hash pověření. Nový typ záznamu nevznikl. `TYPES.md` je přegenerovaný. Server tedy při startu vytvoří pátého agenta (klíč `AGENT_KEY_OPERATOR`, nepovinný, jinak odvozený jako u ostatních agentů). Dva testy balíku 02 počítaly čtyři agenty, teď pět.
- **Server:** nová funkce `presentation` na konci registru. Hlasování (balík 09) volá `registerVotingConfig(config)`, aby ovládání mohlo snížit prahy a zrychlit odpověď města. Nic jiného z hlasování nemění.
- **Seed (balík 01/10):** reset teď běží i ze serveru s nainstalovanými háky všech funkcí. Dvě věci seedu háky balíku 10 odmítaly: veřejná účast na výzvě (účast je nově soukromá, publikum = kámoši ze seedu) a odznaky podepsané člověkem mimo pořadatele (vydavatel je nově instituce pořadatele). Seed nově plní i nové druhy balíku 10: směny dobrovolníků, potvrzení hodin, výměnu hodin za odměnu, přihlášku dítěte do kroužku a přihlášky do divadla.
- **`tools/import/package.json`:** `"sideEffects": false`. Server si pro reset bere seed relativním importem a esbuild díky tomu z balíku nevezme Playwright ani cheerio. **Pro balík 15 (Docker):** sestavení serveru potřebuje zdrojáky `tools/seed` a `tools/import`, ne jen `apps/server` a `packages/*`.
- **Klient:** `App.tsx` má `PresentationRuntime` (sleduje počítadlo resetů a rychlost času). Spodní lišta aplikace: Zprávy, Dění, Sousedé, Medvěd (místo Ukázky). Domov aplikace je rozdělený do skupin a má dlaždice dalších ploch. `AlertBanner` má živou oblast na obalu místo na odkazu (oprava axe `link-name` z poznámky balíku 13) a test webu ji už nevynechává. `AlertTakeover` má volbu `minLevel`. `useSharedRecords` (balík 08) odebírá položku, když živě dorazí její odvolání. `Ask` (balík 07) čte `?odbor=`.
- **Playwright:** druhý server pro scénu prezentace (port `E2E_PORT + 1000`, vlastní kód přednášejícího, databáze v paměti) a projekt `presentation`. Ostatní testy běží jako dřív.

## Rozhodnutí a volby

- **Živé dění po resetu nebo startu serveru** začíná prázdné: výchozí svět ze seedu není dění v místnosti, displej ukazuje jen záznamy, které přišly potom.
- **Živé dění** displej nečte ze sdíleného proudu SSE, ale z vlastního serverového seznamu `/api/presentation/display/events` každých 1,2 s. Seznam skládá server a do klienta pošle jen očištěné události (přezdívka, počet, poloha závady). Obsah ani adresáti soukromé zprávy z endpointu nikdy neodejdou, takže displej je nemá jak ukázat ani omylem. Do dvou vteřin to stihne; při 30 telefonech je to jeden levný dotaz.
- **Počet lidí uvnitř** jsou telefony, které se za poslední dvě minuty ozvaly (náhodné id zařízení v `localStorage`, server ho drží jen v paměti). Není to počet identit.
- **QR kód s přístupovým kódem** ukáže displej jen v prohlížeči, kde je odemčené ovládání přednášejícího. Jinak QR vede na `/app` bez kódu. Balík 13 rozhodl, že kód na plátno nepatří; zadání 14 ho na plátno chce. Zvolil jsem: na plátně v zasedačce ano, ve výkladu (bez přihlášeného přednášejícího) ne.
- **Krizové upozornění na displeji** přebije všechno jen při stupni „nebezpečí“. Varování z výchozího stavu (seed) by jinak zakrylo plátno navždy; ukazuje se jako pruh.
- **Odebrání pověření** zastaví všechny zápisy z telefonů do dané instance (503 s lidskou zprávou). Interní zápisy serveru (agenti, reset, nové pověření) běží dál, jinak by nešlo pověření obnovit. Druhé město zapisuje dál.
- **Reset** běží v serveru (`resetDemo` ze seedu), trvá kolem dvou vteřin. Během resetu server zápisy odmítá. Telefony se o resetu dozví z počítadla resetů do pěti vteřin, smažou si roli a zrychlený čas a vrátí se na `/app?reset=1`. Vlastní klíč zařízení zůstává, identita se zaregistruje znovu.
- **Zabydlení postavy:** po přepnutí do role dostane postava až pět kámošů ze smyšleného světa (smyšlený člověk podepíše svou polovinu kámošství na serveru, telefon svou) a jednu uvítací zprávu.

## Co jsem neudělal a proč

- **„Pozvat Medvěda“ do případu na úřadě** jsem nedělal. Není to levné: konverzace případu má publikum odboru (balík 07) a Medvěd odpovídá jen ve vlastní konverzaci (balík 12). Chtělo by to rozhodnutí, kdo vidí Medvědovu odpověď v případu a jestli Medvěd smí číst obsah případu. Otázka pro zadavatele a balíky 07 a 12.
- **Skutečné zrcadlení, svědci a držitelé klíče** jsou mimo rozsah; na obrazovce Kdo to drží jsou naoko a rentgen to říká.
- **Video záloha** je automatický průchod scénářem bez zvuku (skript v Playwrightu, snímky každou půlvteřinu složené do videa systémovým ffmpeg). Ruční nahrávka s komentářem přednášejícího by byla lepší; leží mimo git, kde, je v pull requestu.
- **Zkouška scénáře nanečisto** proběhla jen automaticky (jeden telefon, displej, ovládání; celý průchod 68 s, reset 4–5 s, telefon zpátky na začátku do 10 s). Na skutečném iPhonu a Androidu jsem demo nezkoušel.

## Průchod a rozcestí

- Rozcestí aplikace jsem prošel ve všech osmi rolích (Já a sedm postav) na šířce 360 px: z domova vede 23 odkazů, všechny se otevřou, žádný nepřeteče do šířky a v konzoli není chyba. Jediná stránka bez skutečného obsahu je **Ukázka** (vzor funkce z balíku 01); nechal jsem ji ve skupině Další, protože na ní stojí test kostry a návod v README. Navrhuji ji před prezentací z rozcestí schovat.
- Rentgen: přehled `/app/rentgen` vypíše všechny popisy (74) a hlídá, že každý má skutečné i naoko. Opravil jsem popisy, které tvrdily šifrování nebo věci, které demo nedělá (Dění, Sousedé, Spolky, Kalendář, Rozhodování, plochy).

## Otázky na zadavatele

1. Smí být přístupový kód v QR kódu na plátně? Teď jen u přihlášeného přednášejícího (viz výše).
2. Má scéna Místnost ukazovat i události z Králova Dvora? Teď ukazuje obě města a u každé události je napsané které.
3. Má odebrání pověření zastavit i zápisy agentů (moderátor, Medvěd)? Teď je nezastaví.

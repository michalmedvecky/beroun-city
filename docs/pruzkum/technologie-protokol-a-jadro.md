# Ověření technologií, kolo 2: protokol záznamů, šifrované zprávy, transparentní log, úložiště a výpočet

**Datum ověření:** 13. 12. 2026
**Navazuje na:** [archiv/prvni-kolo-technologie.md](archiv/prvni-kolo-technologie.md) (kolo 1). Tento dokument nahrazuje kapitoly 1, 2, 5, 6 a 7 z kola 1; ostatní kapitoly kola 1 zůstávají beze změny.

## Jak číst značky

- **[V]** = ověřeno při tomto kole z primárního zdroje (specifikace, zdrojové texty dokumentace, repozitáře, registry balíčků, oficiální blogy). U každého je uveden zdroj a datum nebo verze.
- **[V-cache]** = ověřeno přes nástroj pro stahování stránek, který vrací shrnutí uložené kopie stránky (datum uložení je uvedeno u zdroje). Čísla jsou ze shrnutí, ne z celého textu stránky; před rozhodnutím je vhodná kontrola v původní stránce.
- **Nepodařilo se ověřit** = výslovně neověřeno; u každého je popsáno, co jsem zkoušel.
- Značku [P] (z paměti) jsem v tomto kole nepoužil: co nešlo ověřit, je v oddílu „Stále neověřeno“ a v textu je psáno jako neověřené.

**Omezení tohoto kola (důležité pro posouzení spolehlivosti):** Přímé stahování fungovalo jen pro `raw.githubusercontent.com`, `proxy.golang.org`, `crates.io`, `registry.npmjs.org` a `pypi.org`; `api.github.com` vracel odmítnutí. Weby jako `atproto.com`, `datatracker.ietf.org`, `rfc-editor.org`, `c2sp.org`, `sigsum.org` a ceníky poskytovatelů šly jen přes nástroj WebFetch, jehož hodinový limit je sdílený a byl většinu času vyčerpaný. Proto jsem u atprotu a C2SP četl **zdrojové soubory webu a specifikací v repozitářích** (stejný text jako na webu). U ceníků a limitů některých poskytovatelů je výsledek neúplný; je to uvedeno.

---

## Shrnutí pro netechnika

1. **Spaces (neveřejná data v atprotu) nejsou šifrování a nejsou hotové.** Od 1. 12. 2026 jsou ve veřejné betě a oficiální dokumentace výslovně říká, že jde o řízení přístupu, ne o důvěrnost. Pro soukromé zprávy tedy stále potřebujeme MLS.
2. **Nezměněný referenční server atprotu (PDS) neumí „zápis do 2 ze 3 úložišť“.** Stav účtu drží v souborech SQLite; do S3 jde jen obsah příloh (obrázky, videa). To je největší nesoulad návrhu s atprotem a vyžaduje rozhodnutí (kap. 1).
3. **MLS má dnes tři použitelné knihovny a jednu z nich přímo v TypeScriptu** (`ts-mls` 2.0.0, MIT). Žádná z nich neprošla nezávislým auditem. Postkvantové sady jsou stále jen návrh standardu.
4. **Transparentní log lze provozovat jako sadu statických souborů a aktualizovat ho krátkou úlohou** (Trillian Tessera 1.0.4, příklad „posix-oneshot“). Specifikace logu výslovně počítá s „bezserverovými“ logy a umožňuje jen odříznutí začátku logu, ne mazání uprostřed; proto do logu patří jen otisky.
5. **Úložiště vychází levně, ale má drobná pravidla**: Storj účtuje minimálně 5 USD měsíčně, 50 kB na objekt a 30 dní minimální doby uložení; Hetzner 6,49 EUR měsíčně s 1 TB zahrnutým. Pro 20 tisíc obyvatel s fotkami a krátkými videi vychází úložiště řádově na desítky eur měsíčně.
6. **Minutová úloha je levná (často zdarma v rámci bezplatných limitů), ale jen u některých poskytovatelů.** GitHub Actions minutu nepodporuje (minimum 5 minut), Fly.io plánuje jen po hodinách. Scaleway, Azure Container Apps, Google Cloud Run (přes Cloud Scheduler), AWS (EventBridge Scheduler) a Kubernetes CronJob minutu umí.

---

## Kapitola 1. Protokol pro veřejné podepsané záznamy a přenositelný hosting

### Doporučení pro demo
**AT Protocol s referenčním PDS** v Dockeru na malém VPS, **vlastní lexikony** publikované jako záznamy typu `com.atproto.lexicon.schema` (propojení přes DNS TXT `_lexicon`), identita **did:web** na doméně města. Podpis zařízením jako **pole v záznamu** (`deviceKey`, `sig`, řetěz pověření), ne jako funkce protokolu. **Spaces v demu nepoužívat** (beta, bez šifrování). Soukromé zprávy v demu jen simulovat nebo použít MLS z kap. 2. Čtení bez serveru v demu předvést tak, že se z PDS po minutě vygeneruje statický export (CAR + JSON záznamy) a klient čte jen ten.

Odůvodnění: atproto má hotové standardní kusy, které návrh potřebuje (identita, lexikony, štítky, migrace účtu), a běží jedním příkazem. Nostr je pro demo méně vhodný, protože nemá rotaci klíče ani nativní delegaci (viz Alternativy).

### Doporučení pro ostrý provoz
Nerozhodovat dopředu mezi „PDS“ a „vlastní zapisovač“; rozhodnout po prototypu, který odpoví na jednu otázku: **lze splnit „zápis do 2 ze 3 úložišť a čtení ze statických souborů“ s nezměněným PDS?** Z ověřených zdrojů vychází:

1. **Veřejná vrstva**: atproto datový model (DID, záznamy ve schématech lexikonů, štítky), identita **did:web** na doméně města nebo **did:plc** (nyní má nezávislého správce, viz Stav). Záznamy ponesou podpis zařízení jako pole lexikonu.
2. **Zápisová cesta**: referenční PDS je stavový server (SQLite na účet). Do S3 kompatibilního úložiště jde jen obsah příloh; stav účtu se zálohuje nástrojem Litestream, což je záloha, ne zápis do 2 ze 3. Buď (a) PDS provozovat jako jediný zapisovač a z něj generovat statické exporty a zálohy do více úložišť, nebo (b) napsat tenký zapisovač, který mluví standardním atprotem (sync, getRepo), ale drží stav v našem úložišti. Varianta (b) je vlastní kód, nikoli vlastní protokol, ale je to významná práce a musí splnit požadavky na kompatibilitu.
3. **Soukromé zprávy**: MLS (kap. 2), ne Spaces.
4. **Expirace**: pole `expiresAt` v lexikonu + naše úloha, která záznam smaže (atproto expiraci nemá). Štítky mají vlastní pole `exp`, ale to jen skrývá štítek, nemaže data.
5. **Nostr jako záložní varianta**, pokud se ukáže, že stavový PDS nelze v návrhu udržet.

### Stav (vše ke 13. 12. 2026)

**Referenční PDS**
- Balíček `@atproto/pds` **0.7.0**, vydán 11. 12. 2026, licence MIT [V] https://registry.npmjs.org/@atproto/pds . Repozitář PDS s instalací a Dockerem je pod MIT i Apache-2.0 [V] https://raw.githubusercontent.com/bluesky-social/pds/main/README.md .
- Doporučený server pro instalaci: Ubuntu 24.04, **1 GB RAM, 1 CPU jádro, 20 GB SSD, 1 až 20 uživatelů**; veřejná IPv4, DNS, porty 80/443 [V] README PDS (výše). Pro tisíce uživatelů dokumentace „Going to production“ doporučuje „hardening“, S3 kompatibilní úložiště pro bloby, Litestream pro zálohy SQLite, hlídání PLC rotačního klíče (KMS/HSM), případně Redis při více procesech [V] https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/guides/going-to-production/en.mdx . Konkrétní nároky na provoz pro 20 tisíc účtů v žádném zdroji nejsou; **nepodařilo se ověřit** (nebyl nalezen žádný benchmark ani doporučení pro tuto velikost).
- **PDS nad S3 pro bloby: ano.** Zdrojový kód konfigurace obsahuje `PDS_BLOBSTORE_S3_BUCKET`, `…_REGION`, `…_ENDPOINT`, `…_FORCE_PATH_STYLE`, přístupové klíče a (od 0.7.0) volitelné předpodepsané URL pro stahování `PDS_BLOBSTORE_S3_PRESIGNED_DOWNLOADS` [V] https://raw.githubusercontent.com/bluesky-social/atproto/main/packages/pds/src/config/env.ts a CHANGELOG `packages/pds`. Jinak se bloby ukládají na disk (`PDS_BLOBSTORE_DISK_LOCATION`). Stav účtu (repozitář) zůstává v SQLite [V] Going to production.
- Existují komunitní implementace PDS: Tranquil PDS (Rust), Cocoon (Go) [V] https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/guides/self-hosting/en.mdx . Jejich zralost jsem neověřoval.
- Relay po Sync 1.1 nemusí uchovávat archivní kopie dat sítě [V] self-hosting (výše).

**Lexikony a jejich publikace** [V] https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/specs/lexicon/en.mdx : schémata se publikují jako záznamy `com.atproto.lexicon.schema` v repozitáři (klíč záznamu je NSID); doména NSID se s repozitářem propojí DNS TXT záznamem `_lexicon.<obrácená doména>` (příklad: `app.toy.record` se rozlišuje přes `_lexicon.toy.app`); rozlišení není hierarchické; změny DNS se nevysílají na firehose, takže cache nemá být dlouhá. Lexikon je „zpevněn“, jakmile jej použije třetí strana, a poté nesmí měnit kompatibilitu.

**Štítky, labelery, Ozone** [V] https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/specs/label/en.mdx : štítek je podepsaný objekt (`src`, `uri`, `val`, `neg` pro odvolání, `exp` pro expiraci, `sig`); podpisový klíč se hledá v DID dokumentu pod `#atproto_label`; klient/AppView štítky aplikuje, expirované nemá zobrazovat. Ozone: webové rozhraní + backend pro hlášení, zásahy, štítky a e-maily moderátorům, hostování přes Docker, licence „MIT nebo Apache 2.0“ [V] https://raw.githubusercontent.com/bluesky-social/ozone/main/README.md . Od 11. 5. 2026 existuje „report-based moderation in Ozone“ a od 20. 11. 2026 moderace uvnitř Spaces (u skupiny „mini-Ozone“ s rolemi použít štítek, číst hlášení, řešit hlášení) [V] názvy a text https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/blog/moderation-in-spaces/en.mdx .
- **Feed generátory:** v načtených zdrojích jsem nenašel specifikaci; v seznamu blogu je 24. 9. 2026 příspěvek „MySky: Open, Controllable Feed Infrastructure“ (jen titulek, [V] https://atproto.com/blog). **Nepodařilo se ověřit** aktuální technický popis feed generátorů (zkoušel jsem lexikon `app.bsky.feed.generator` v repozitáři atproto na `main` cestě `lexicons/app/bsky/feed/generator.json`, vrátil 404, a přímé stránky blogu).

**Identita**
- `did:web` v atprotu: podporovány jen DID na úrovni hostitele (**bez cest**), stejná omezení domén jako u handle [V] https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/specs/did/en.mdx . Podpisový klíč je v DID dokumentu pod `#atproto`; nově i klíč `#atproto_kem` pro Spaces.
- `did:plc`: strukturou „strongly consistent“ adresář s rotací klíčů a transparentním logem operací; referenční implementace v TypeScriptu a Go. **V roce 2026 byla založena PLC Organization jako neutrální správce** (`plcred.org`); blog z 19. 9. 2025 oznamoval švýcarský spolek (Swiss Association). [V] https://raw.githubusercontent.com/did-method-plc/did-method-plc/main/README.md a https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/blog/plc-directory-org/en.mdx . V tomto kole jsem nezjistil, kdo je v radě ani zda je ten spolek právě `plcred.org`; **nepodařilo se ověřit**. Autoři sami píšou, že nečekají jeden globální adresář jako konečnou architekturu.
- Od února 2026 existují „PLC Read Replicas“ a od března 2026 veřejné zrcadlo „Hubble“ (jen titulky v seznamu blogu, obsah nečten) [V-titulek] https://atproto.com/blog .
- Hluboký bod k časování: **ECDSA podpisy v atprotu mají být nahrazeny ML-DSA** (příspěvek „Post-Quantum Atproto“, 4. 12. 2026); dotčené jsou commity repozitáře, operace PLC, OAuth; MST a SHA-256 ne. **Žádný termín migrace** [V] https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/blog/post-quantum-atproto/en.mdx .

**Migrace účtu** [V] https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/guides/account-migration/en.mdx : popsaná, v provozu; export repozitáře (CAR), bloby se stahují a nahrávají po jednom až po importu repozitáře, upload je u referenčního PDS omezen na 1000 blobů za 24 h na IP (obejde se konfigurací); u `did:plc` podepíše operaci starý PDS (potřebuje e-mailový token) a nový PDS ji odešle do PLC; u `did:web` nebo `did:plc` s vlastním rotačním klíčem to uživatel udělá sám („adversarial migration“ při nespolupracujícím starém PDS). Při změně domény PDS se musí každý účet migrovat zvlášť. Důsledek pro návrh: **přenositelnost mezi provozovateli existuje, ale vyžaduje vlastní rotační klíč uživatele nebo města**; město jako držitel rotačního klíče je jedna z možností pro did:plc.

**Spaces (neveřejná data)**
- Alfa 20. 8. 2026; **veřejná beta od 1. 12. 2026**; podpora zapnutá v Bluesky a dalších infrastrukturách, přes 1300 PDS do 24 hodin; oficiálně „konec fáze návrhu a počátečního vývoje“, žádné datum GA [V] https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/blog/the-spaces-public-beta-is-now-live/en.mdx (1. 12. 2026). Změny protokolu mají být odteď „minimalizovány a řízeny jako u produkčního softwaru“; alfa PDS se na produkci nemigruje hladce; propagace pro koncové uživatele až od začátku 2027 [V] příspěvek „Getting Ready for the Spaces Public Beta“, 13. 11. 2026.
- **Co to je:** jmenný prostor záznamů pod autoritou jednoho účtu; záznamy leží v oprávněných repozitářích na PDS autora; autorita prostoru rozhoduje, kdo smí číst; synchronizace jde přímo z PDS a ne přes firehose (jiný mechanismus než veřejná síť) [V] https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/specs/space/en.mdx .
- **Šifrují?** **Ne.** Oficiálně: „Space data is not end-to-end encrypted (E2EE), and does not provide cryptographic guarantees of confidentiality“ [V] specs/space (výše); „Spaces are a means of access control, not encryption; Space records are stored in a PDS like any others“ [V] https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/guides/spaces/en.mdx . Stránka specifikace říká, že úplná specifikace na webu zatím není a odkazuje na „spaces proposal“ (0016-permissioned-data).
- **Mazání:** `create`, `put` a `delete` záznamů ve Spaces fungují jako u veřejných záznamů [V] guides/spaces-data. Odstranění člena nebo účtu ze Spaces: autorita prostoru může vyloučit člena a odebrat obsah [V] blog „Moderation in Spaces“.
- **Pro náš návrh:** Spaces neřeší soukromé zprávy ani „šifrovaný text ve veřejném úložišti“, nemají statické čtení a každý čtenář musí projít autorizací u PDS. Mohou být užitečné později pro „neveřejné, ale ne šifrované“ skupinové obsahy, pokud to politika dovolí.

**E2EE zprávy**
- Nejsou součástí atprotu. Jarní roadmapa 2026 (24. 3. 2026) E2EE nezmiňuje [V] https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/blog/2026-spring-roadmap/en.mdx (hledáno „encrypt“, „E2EE“, bez nálezu). Příspěvek o postkvantovém atprotu píše, že „v protokolu není žádný šifrový text“, který by šlo zachytit a později dešifrovat [V].
- **Germ Network**: samostatná aplikace, která používá **MLS** a integruje se s atprotem (klíč propojený s handle); v červenci 2025 v betě pro iOS; tým čtyř lidí; není součástí protokolu [V] https://techcrunch.com/2025/07/30/germ-brings-end-to-end-encrypted-messages-to-bluesky (stav 30. 7. 2025, uložená kopie z 8. 12. 2026). Android verze Germ (titulek The Register z 20. 11. 2026) [V-titulek]; obsah nečten.
- **Encrypted Spaces** (Harvard Applied Social Media Lab + Microsoft Research, 11. 6. 2026): cloudové úložiště pro kolaborativní aplikace se serverově neznámými klíči; **o atprotu ani MLS stránka nic neříká** [V-cache] https://cyber.harvard.edu/story/2026-06/applied-social-media-lab-launches-encrypted-spaces . Nelze zaměňovat s atproto Spaces.

**IETF pracovní skupina**
- Skupina se jmenuje **ATP** („Authenticated Transfer Protocol“), nikoli „atproto“ (odkaz z kola 1 `…/wg/atproto/about/` byl špatný; správně `datatracker.ietf.org/wg/atp/about/`). Schválena koncem března 2026, oznámena 2. 4. 2026. **Rozsah (charter):** struktura veřejného repozitáře (MST), synchronizace veřejných repozitářů (např. firehose), schéma AT URI, požadavky na systémy rozlišování identifikátorů a registr doporučených (PLC, did:web). **Mimo rozsah:** neveřejná data, aplikační schémata nebo API, publikace lexikonů, štítkování a moderace. Skupina může být později rozšířena. Předsedají Mallory Knodel a Shuping Peng, ředitelem oblasti je Andy Newton. Výchozí text: `draft-holmgren-at-repository`, rozdělit na MST a synchronizaci [V] https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/blog/kicking-off-the-atp-working-group/en.mdx .
- Zasedání v IETF 126 (Vídeň, 18. až 24. 7. 2026) a IETF 127 (San Francisco, 14. až 20. 11. 2026) jsou v plánu skupiny [V] týž příspěvek. Zápis ze zasedání 126 jsem **nečetl** a to, zda existuje RFC, **nepodařilo se ověřit** (`datatracker.ietf.org` a `rfc-editor.org` jsou ze sandboxu nedostupné).

**Mazání záznamu a blobu a co zůstane**
- Záznam: repozitář je mapa cest na záznamy v Merkle Search Tree; jakákoli změna včetně mazání změní kořenový hash; **tvar stromu závisí jen na aktuálním obsahu, ne na historii**; commit verze 3 má `prev` prakticky vždy `null`, takže v repozitáři **neleží řetěz starších verzí ani náhrobek** [V] https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/specs/repository/en.mdx . Commit podepisuje aktuální podpisový klíč účtu; po rotaci klíče je nutný nový commit.
- **Co zůstane mimo repozitář:** firehose události obsahují rozdíl (CAR slice) včetně operace `delete` a odkazu `prev` na předchozí verzi záznamu (CID); kdokoli, kdo stream odebíral nebo zrcadlí, může mít starou verzi [V] https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/specs/sync/en.mdx . Specifikace žádá, aby zrcadla respektovala smazání „během sekund až minut“ a **nedoporučuje veřejně rozdávat statické hromadné snímky** (archivní datasety, torrenty). Nelze vynutit u třetích stran; veřejné zrcadlo Hubble existuje [V-titulek].
- Blob: nahraný blob je dočasný a nepřístupný, dokud ho záznam neodkáže; neodkazované dočasné bloby se mají garbage-collectovat (min. 1 h, doporučeně několik hodin); **při smazání posledního záznamu, který blob odkazuje, server blob smaže**; při smazání účtu se bloby smažou „v rozumné době“; server smí blob zneprístupnit i samostatně; bloby se adresují obsahem (CID s kodekem raw) [V] https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/specs/blob/en.mdx . Úplné CAR exporty bloby neobsahují.
- **Důsledek:** „fyzické smazání“ v PDS je reálné pro jeho vlastní úložiště, ale nelze zaručit pro firehose odběratele a zrcadla. Pro děti a citlivý obsah to neznamená záruku; obsah, který nemá přežít, nesmí být nikdy publikován veřejně nešifrovaně.

**Lze repozitář vystavit jako statické soubory?**
- `com.atproto.sync.getRepo` vrací CAR v1 (nepodepsaný požadavek) se všemi záznamy, uzly MST a aktuálním podepsaným commitem [V] specs/sync a specs/repository. CAR je tedy souborový formát a lze jej periodicky vygenerovat a uložit jako soubor; specifikace to **výslovně připouští pro zrcadla, pokud rychle (sekundy až minuty) respektují změny** [V] specs/sync. Minutový cyklus tomu odpovídá.
- Neověřeno v praxi: neexistuje (v načtených zdrojích) klient ani AppView, který by čet repozitář ze statického CAR místo z XRPC `getRecord`. Statický čtecí klient by byl náš nebo by musel obejít XRPC. **Nepodařilo se ověřit** existenci hotového statického čtení; zkoušel jsem specifikace sync a self-hosting a seznam blogu.
- Řazení bloků v „streamable“ CAR bylo k únoru 2026 rozpracované [V] specs/repository.

### Alternativy

**Nostr (záložní varianta)** [V] https://raw.githubusercontent.com/nostr-protocol/nips/master (soubory NIP, čteno 13. 12. 2026):
- **NIP-09 (žádost o smazání, kind 5):** relay SHOULD smazat nebo přestat publikovat odkazované události stejného autora; relaye mají žádost uchovávat „neomezeně“ a klienti ji mají rozesílat dál; stav `draft optional relay`. Smazání tedy není záruka.
- **NIP-40 (expirace):** tag `expiration` s Unix časem; události mají být po expiraci považovány za expirované a relay je SHOULD smazat. `draft optional relay`. Opět jen doporučení.
- **NIP-44 (šifrované payloady):** secp256k1 ECDH + HKDF + ChaCha20 + HMAC-SHA256; sám říká, že architektura relayí ztěžuje metadatovou ochranu, forward secrecy a post-compromise secrecy.
- **NIP-17 (soukromé DM) + NIP-59 (gift wrap):** zprávy zapečetěné (kind 13) a obalené (kind 1059) pro každého příjemce; místnost je určena množinou `pubkey` + `p` tagů; **při změně člena vznikne nová místnost s čistou historií**; bez forward secrecy.
- **NIP-29 (skupiny řízené relayem):** skupinu vynucuje konkrétní relay; skupinu lze přesunout nebo „forkovat“ zkopírováním historie na jiný relay; text nezmiňuje šifrování obsahu.
- **NIP-EE (MLS nad Nostrem)** je „unrecommended“ a nahrazen protokolem **Marmot**; Marmot má stav „adopted“, používá Nostr klíče jako identitu, MLS pro klíče skupiny a Nostr události jako payload; transport je podle textu nezávislý na relayích a vyžaduje redundantní doručování [V] https://raw.githubusercontent.com/marmot-protocol/marmot/master/README.md .
- **NIP-B7 / Blossom:** servery ukládají bloby adresované SHA-256; seznam serverů uživatele je událost kind 10063; BUD-12 definuje `DELETE /<sha256>`, `GET /list/<pubkey>` je označen jako nedoporučený [V] https://raw.githubusercontent.com/hzrd149/blossom/master/README.md .
- **NIP-26 (delegace podpisu)** je „unrecommended“ („adds unnecessary burden for little gain“) [V].
- Nostr je blíž modelu „každý záznam podepsaný klíčem zařízení“ (klíč události je klíč autora), ale **klíč je identita** (žádná rotace) a delegace města provozovateli standardem není.

**ActivityPub, Matrix, Solid, Iroh, Willow, p2panda:** v tomto kole znovu neověřovány; viz kolo 1 a „Stále neověřeno“.

### Co chybí vůči návrhu
1. **Zápis do 2 ze 3 úložišť** pro stav účtu: referenční PDS ho neumí (SQLite + Litestream záloha); do S3 jdou jen bloby.
2. **Čtení ze statických souborů bez serveru**: CAR export je možný a specifikací povolený, ale chybí klient čtoucí ze statiky.
3. **Podpis klíčem zařízení**: commit je podepsán klíčem účtu; zařízení musí být pole v záznamu (rozšíření lexikonu, vlastní ověřovač).
4. **Expirace**: v protokolu není (štítky mají `exp`, záznamy ne).
5. **Šifrované soukromé zprávy**: Spaces nešifrují; potřebujeme MLS (kap. 2).
6. **Delegace město → provozovatel**: v atprotu není nativní pověření na 90 dní; přenositelnost přes rotační klíče PLC a migraci je něco jiného než časově omezené pověření provozovatele.
7. **Mazání u třetích stran**: nelze vynutit u zrcadel a odběratelů firehose.

### Rizika
- Spaces jsou beta a PQ migrace ECDSA → ML-DSA bude vyžadovat změnu všech podpisových klíčů v dlouhodobém horizontu bez termínu.
- IETF rozsah vylučuje neveřejná data, lexikony a štítkování, takže tyto kusy zůstanou bez standardizace.
- Závislost na rozhodnutích Bluesky PBC (referenční PDS, Spaces) i při nezávislém PLC.
- PLC Organization je nová; její pravidla (limity, poplatky) jsem neověřil.

### Zdroje
- https://raw.githubusercontent.com/bluesky-social/atproto-website/main/src/app/%5Blocale%5D/ (specs: repository, sync, blob, did, lexicon, label, space; guides: spaces, spaces-data, space-sync, account-migration, self-hosting, going-to-production; blog: the-spaces-public-beta-is-now-live, getting-ready-for-the-spaces-public-beta, moderation-in-spaces, post-quantum-atproto, plc-directory-org, kicking-off-the-atp-working-group, 2026-spring-roadmap), čteno 13. 12. 2026; veřejná podoba na https://atproto.com/
- https://atproto.com/blog (seznam příspěvků, čteno 13. 12. 2026, nástroj WebFetch)
- https://raw.githubusercontent.com/bluesky-social/pds/main/README.md ; https://registry.npmjs.org/@atproto/pds ; https://raw.githubusercontent.com/bluesky-social/atproto/main/packages/pds/src/config/env.ts
- https://raw.githubusercontent.com/bluesky-social/ozone/main/README.md ; https://raw.githubusercontent.com/did-method-plc/did-method-plc/main/README.md
- https://techcrunch.com/2025/07/30/germ-brings-end-to-end-encrypted-messages-to-bluesky ; https://cyber.harvard.edu/story/2026-06/applied-social-media-lab-launches-encrypted-spaces
- https://github.com/nostr-protocol/nips (soubory 09, 17, 26, 29, 40, 44, 59, B7, EE); https://github.com/marmot-protocol/marmot ; https://github.com/hzrd149/blossom

---

## Kapitola 2. Šifrované skupinové zprávy (MLS)

### Doporučení pro demo
**MLS (RFC 9420)** přes **`ts-mls` 2.0.0** (čistý TypeScript, MIT, běží v prohlížeči i Node.js) s klasickou sadou `MLS_128_DHKEMX25519_AES128GCM_SHA256_Ed25519` (kód 1). Doručovací službou je v demu jednoduchý seřazený seznam šifrovaných commitů a Welcome zpráv v úložišti (zápis provádí minutová úloha nebo ručně). Bez postkvantových sad. Kryptografie nemusí být v demu úplná, ale **demo musí jasně říkat, že knihovna nebyla auditována**.

Alternativa pro silnější WASM základ: OpenMLS (`js` feature) nebo mls-rs; obě vyžadují vlastní WASM obálku a (OpenMLS) jsou v tomto stavu „experiment“ (viz Stav).

### Doporučení pro ostrý provoz
- **Knihovna:** rozhodnout po vlastním měření a **před nasazením zadat nezávislý audit**. Kandidáti: OpenMLS (nejrozšířenější, PQ sady podle draftu), mls-rs (AWS, prohlašuje shodu s RFC 9420, žádný audit), `ts-mls` (nejsnazší v prohlížeči, bez auditu). Žádný zdroj neuvádí dokončený nezávislý audit žádné z těchto tří knihoven.
- **Doručení bez důvěryhodného serveru:** MLS vyžaduje, aby se skupina shodla na **jednom Commitu ukončujícím každou epochu**. Doporučená architektura: **seřazený append-only seznam handshake zpráv** (v kap. 5 můžeme použít stejnou „sekvenční“ úlohu); klienti aplikují první platný Commit pro epochu a ostatní ignorují, což je „strongly consistent“ DS z architektury MLS. Zpráva aplikačních dat řazení nepotřebuje (MLS toleruje i výrazně opožděné zprávy, dle politiky).
- **Nepoctivý DS může zprávy přeřadit nebo rozdělit skupinu;** detekce je jen porovnáním `epoch_authenticator` mimo pásmo; robustnější mechanismus je v draftu MLS extensions. Pro ostrý provoz proto doporučuji, aby **hash stavu epochy skupiny vstupoval i do transparentního logu** (kap. 5) nebo aby se `epoch_authenticator` porovnával automaticky (návrh, ne z literatury).
- **Postkvantové sady:** použít, až bude draft RFC, nebo (ještě před tím) hybridní sadu z draftu s vědomím, že kódy ještě nejsou finální (viz Stav).

### Stav (vše ke 13. 12. 2026)

**Standardy**
- **RFC 9420** (MLS protokol) je uvedeno jako implementované specifikace v README OpenMLS i mls-rs [V]. Číslo **RFC 9750** pro architekturu jsem v zdrojích potvrdil jen nepřímo (zdrojový text architektury je v repozitáři `mlswg/mls-architecture` jako `draft-ietf-mls-architecture-latest`); číslo RFC **nepodařilo se ověřit** z rfc-editor.org (nedostupné).
- **PQ sady: `draft-ietf-mls-pq-ciphersuites`** (autoři R. Mahy, R. L. Barnes), pracovní dokument MLS WG, **dosud ne RFC** (v tabulce kódů je stále zástupné „RFCXXXX“). Verze nalezené ve výsledcích hledání: -01 (listopad 2025), -03 (březen 2026), -05 a -06 (červenec 2026) [V-titulky výsledků hledání]. **OpenMLS ve změnovém logu uvádí přechod na kódy bodů z `-08`** [V] https://raw.githubusercontent.com/openmls/openmls/main/CHANGELOG.md , takže aktuální verze draftu je **nejméně -08**; přesné datum -07/-08 jsem nezjistil (datatracker nedostupný).
- **Kódy sad v aktuálním textu draftu** (hlavní větev, 13. 12. 2026) [V] https://raw.githubusercontent.com/mlswg/mls-pq-ciphersuites/main/draft-ietf-mls-pq-ciphersuites.md : 0x0010 `MLKEM768X25519_AES128GCM_SHA256_Ed25519`, 0x0011 totéž s AES256 a SHA384, 0x0012 a 0x0013 `MLKEM768P256 … P256`, 0x0014 `MLKEM1024P384 … P384`, 0x0015 až 0x0017 čistý ML-KEM s klasickým podpisem, 0x0020 až 0x0022 s podpisem **ML-DSA** (44, 65, 87). Hybridní sady s klasickým podpisem mají PQ důvěrnost, ale ne PQ autentizaci. Kódy jsou v registru zatím „provisional“ až do vydání RFC.
- Související drafty ve skupině: architektura, rozšíření (`draft-ietf-mls-extensions`: AppEphemeral, safe AAD), federace (`draft-ietf-mls-federation`, informational) [V] repozitáře `mlswg/*`.

**Knihovny** (verze k 13. 12. 2026)

| Knihovna | Verze | Licence | Prohlížeč / WASM | Audit | Poznámky |
|---|---|---|---|---|---|
| **OpenMLS** (Rust) | stabilní **0.9.2** (22. 10. 2026), **0.10.0-rc.2** (8. 12. 2026); změnový log eviduje 0.10.0 k 23. 11. 2026 | MIT | feature `js`; **CI WASM jen překládá, netestuje** (README); změnový log ale uvádí, že feature `js` stačí ke spuštění testů na `wasm32-unknown-unknown`; adresář `openmls-wasm` je „Wasm Bindings **Experiment**“ | v README ani SECURITY.md žádný audit neuveden | Spravují Phoenix R&D a CE Labs; sady 1 až 3 klasické, PQ sady za feature `draft-ietf-mls-pq-ciphersuites`; poskytovatelé krypta: RustCrypto, libcrux; úložiště sqlite |
| **mls-rs** (Rust, AWS Labs) | **0.58.1** (10. 12. 2026) | Apache-2.0 **nebo** MIT | „Support for WASM builds“; provider „Web Crypto“ pro sady 2, 5, 7 je **experimentální** | „**has not yet received a full security audit by a 3rd party**“ | OpenSSL a AWS-LC provider stabilní; podpora X.509; PQ benchmark feature (`mls-rs-crypto-awslc/post-quantum`); `gsma_rcs_e2ee_feature` |
| **`ts-mls`** (TypeScript) | **2.0.0** (npm 30. 11. 2026; první vydání 10. 7. 2025) | MIT | prohlížeč, Node.js 20+, serverless | „has not undergone a formal security audit“ | jediná závislost `@hpke/core`; PQ sady s **vlastními soukromými kódy 0xf007 až 0xf018, ne s kódy draftu** (nekompatibilní s OpenMLS PQ) |
| **Wire CoreCrypto** (Rust + JS) | npm `@wireapp/core-crypto` **11.0.7** | **GPL-3.0** | JS vazby, WASM | neověřeno | používá **vlastní fork OpenMLS**; je to produkt Wire, ne obecná knihovna |

Zdroje: crates.io API (openmls, mls-rs), registry.npmjs.org (ts-mls, @wireapp/core-crypto), README a Cargo.toml v repozitářích openmls/openmls, awslabs/mls-rs, LukaJCB/ts-mls, wireapp/core-crypto, čteno 13. 12. 2026.

**Produkční nasazení MLS (doloženo)**
- **Wire**: core-crypto stojí na forku OpenMLS [V] https://raw.githubusercontent.com/wireapp/core-crypto/main/Cargo.toml .
- **Apple Messages a Google Messages (RCS)**: end-to-end šifrované RCS podle **GSMA RCS Universal Profile 3.0, který implementuje MLS**; podle EFF z 12. 5. 2026 iOS 26.5 E2EE RCS přidává, Apple to stále označuje jako beta a funkce závisí na operátorovi [V-cache] https://www.eff.org/deeplinks/2026/05/victory-end-end-encrypted-rcs-comes-apple-and-android-chats .
- **Discord (DAVE, audio a video)**: skupinová výměna klíčů přes MLS, hlasová brána funguje jako doručovací a autentizační služba; od září 2024 přednostně, od roku 2025 povinné [V] https://raw.githubusercontent.com/discord/dave-protocol/main/README.md a protocol.md .
- **Germ Network**: MLS nad atprotem (beta 2025) [V] viz kap. 1.
- Cisco Webex a další: **nepodařilo se ověřit** (nenalezen primární zdroj v tomto kole).

**Doručovací služba a pořadí commitů** [V] https://raw.githubusercontent.com/mlswg/mls-architecture/main/draft-ietf-mls-architecture.md :
- Skupina musí mít lineární historii epoch a shodnout se na jednom Commitu, který epochu ukončí; dva současné Commity pro stejnou epochu jsou reálné riziko.
- Dvě třídy DS: **silně konzistentní** (DS rozhoduje remízy; „většina DS bude toto“) a **eventuálně konzistentní** (klienti si pořadí řeší sami, deterministickým pravidlem; po přijetí Commitu uchovávají kopii předchozího stavu a po rozhodnutí ji **musí brzy smazat, jinak se ztrácí forward secrecy**).
- Welcome zprávy se musí párovat s vítězným Commitem.
- Zlovolný DS může zprávy přeřadit nebo poskytnout různým uživatelům různé pohledy; protiopatření: čítač generace (per odesílatel), porovnání `epoch_authenticator` mimo pásmo; robustnější mechanismus zmiňuje draft rozšíření.
- **Pro náš návrh (úvaha, ne citace):** minutová úloha může být „ordering server“ pro handshake zprávy (sekvence v logu), takže commit trvá nejméně jednu minutu a kolizní commity jsou odmítnuty v pořadí logu.

**Sdílení historie novému členovi** [V] arch. text: nový člen (i nové zařízení stejného uživatele) **nezíská přístup k historii**; MLS obnovu historie nepodporuje; aplikace ji může zajistit mimo MLS, což **může oslabit forward secrecy a post-compromise security**. Odebraný člen si ponechá, co už viděl.

**Skrytí metadat** [V] arch. text: MLS předpokládá, že metadata před síťovými pozorovateli chrání **transportní vrstva (TLS/QUIC)**; hlavička šifrovaných zpráv obsahuje „velmi málo“ informací; handshake zprávy mohou být šifrované (`PrivateMessage`) nebo veřejné (`PublicMessage`) a šifrované dávají lepší soukromí. Při uložení šifrovaných zpráv do **veřejného** úložiště tedy odpadá ochrana transportem: pozorovatel uvidí identifikátor skupiny, velikosti, čas, vzor přístupů a (u `PublicMessage`) strukturu handshake. Ochrana vyžaduje další vrstvu (nepodařilo se v tomto kole ověřit konkrétní standard pro MLS: Oblivious HTTP, sealed sender atd. jsem nečetl). **Nepodařilo se ověřit** podporu paddingu zpráv v knihovnách.

### Alternativy
- **Marmot (MLS nad Nostrem)**: viz kap. 1; sdílí MLS jádro, mění identitu a transport.
- **Signal protokol / Matrix (Olm, Megolm)**: v tomto kole znovu neověřovány (nejsou v rozsahu otázek).
- **Vlastní šifrování obsahu záznamu (např. HPKE obálka)**: pro jednorázové zprávy bez skupiny jednodušší, ale bez PCS a bez správy členství; není vhodné pro instituci.

### Co chybí vůči návrhu
1. **Audit** žádné z uvedených knihoven.
2. **Seřazení commitů bez serveru** je mimo MLS; nutná sekvenční úloha a kontrola stavu epochy (viz výše).
3. **Skrytí metadat** ve veřejném úložišti: MLS ji nepokrývá.
4. **Moderace obsahu AI**: u šifrovaného obsahu nelze moderovat, co nevidíme (rozhodnutí o politice, viz kolo 1 „Rozpory“).
5. **Postkvantové sady**: draft, kódy provisional; `ts-mls` používá jiné kódy než draft.
6. **Instituce jako skupina s proměnlivým členstvím**: funguje (Add/Remove commit), ale každý Commit vyžaduje aktivního člena nebo správce; velikosti stovek členů neověřeny měřením v tomto kole.

### Rizika
- Nezávisle neauditované knihovny; kód v prohlížeči je citlivý na XSS a kompromitaci balíčků.
- Změna kódů PQ sad před vydáním RFC (OpenMLS již jednou kódy změnilo: -05 → -08).
- Licence Wire CoreCrypto je GPL-3.0; kompatibilitu s AGPL projektem je třeba právně potvrdit (nepodařilo se ověřit).
- Rozdělení skupiny zlovolným DS bez automatické detekce.

### Zdroje
- https://raw.githubusercontent.com/openmls/openmls/main/README.md, CHANGELOG.md, SECURITY.md, openmls-wasm/README.md ; https://crates.io/api/v1/crates/openmls
- https://raw.githubusercontent.com/awslabs/mls-rs/main/mls-rs/README.md, mls-rs/Cargo.toml ; https://crates.io/api/v1/crates/mls-rs
- https://raw.githubusercontent.com/LukaJCB/ts-mls/main/README.md ; https://registry.npmjs.org/ts-mls ; https://registry.npmjs.org/@wireapp/core-crypto
- https://raw.githubusercontent.com/mlswg/mls-pq-ciphersuites/main/draft-ietf-mls-pq-ciphersuites.md ; https://raw.githubusercontent.com/mlswg/mls-architecture/main/draft-ietf-mls-architecture.md ; https://raw.githubusercontent.com/mlswg/mls-extensions/main/draft-ietf-mls-extensions.md
- https://raw.githubusercontent.com/wireapp/core-crypto/main/Cargo.toml ; https://raw.githubusercontent.com/discord/dave-protocol/main/README.md ; https://www.eff.org/deeplinks/2026/05/victory-end-end-encrypted-rcs-comes-apple-and-android-chats

---

## Kapitola 5. Transparentní log a svědci

### Doporučení pro demo
**Statický log ve formátu tlog-tiles** vytvářený příkladem **`posix-oneshot`** z Trillian Tessera (jednorázový příkaz, který zapíše dávku záznamů do logu uloženého jen jako soubory) a vystavený jako statické soubory (nginx, objektové úložiště). **Bez svědků**, nebo s jedním vlastním svědkem. Do logu vkládat **jen otisky** záznamů (viz níže).

### Doporučení pro ostrý provoz
- **Tessera (Go) v úloze každou minutu** (sekvenovat, integrovat, publikovat kontrolní bod), ovladač POSIX s následnou synchronizací souborů do objektových úložišť nebo ovladač „AWS“ s lokální MySQL a S3 kompatibilním úložištěm. **Svědci** podle **C2SP tlog-witness**; politika svědků (kolik svědků z kolika) je součástí konfigurace.
- **Svědci nezávislí na městě**: přijmout jen taková, kde je možné prokázat nezávislého provozovatele. Veřejná síť existuje (witness-network.org), ale **seznam provozovatelů a počet svědků jsem nezískal** (stránka je neuvádí). Do ostrého provozu je nutné **sjednat konkrétní svědky písemně** (např. univerzity, spolky, NGO) a zveřejnit jejich klíče.
- **Log jen otisků** s **solí**: list = H(sůl ‖ záznam); sůl uložena u obsahu a smazána spolu s ním; záznamy o správě (pověření, rotace) jsou v logu celé (nejsou osobní). Je to **návrhová úvaha, ne ověřená praxe**.
- Pokud se bude používat **pruning** (odříznutí začátku logu), musí být předem definovaná retenční politika; jinak se logy nesmí odřezávat.

### Stav (ke 13. 12. 2026)

**Trillian Tessera** (Go knihovna) [V]:
- Verze **v1.0.4** (16. 7. 2026) podle Go proxy; předchozí verze 1.0.1 až 1.0.3; vyžaduje Go 1.26 [V] https://proxy.golang.org/github.com/transparency-dev/tessera/@latest a go.mod. README: „generally available and production ready“ (od Beta v0.2.0), stabilní API, migrace dat mezi verzemi a ovladači hotová, podpora svědků hotová, monitoring hotový [V] https://raw.githubusercontent.com/transparency-dev/tessera/main/README.md . Plánováno: zrcadlené logy (částečně), předřazené logy (ne), podpora Merkle Tree Certificates (částečně).
- **Úložiště:** nativní ovladače **GCP, AWS, POSIX** (appender, antispam, garbage collection ✅; migrace ⚠️). „Pokud nepoužíváte cloud“: POSIX, nebo ovladač „AWS“ s **lokální MySQL a S3 kompatibilním úložištěm**. Ovladač AWS drží koordinaci zápisu v Aurora MySQL a dlaždice v S3. **Žádný ovladač pro Storj ani obecné S3 bez MySQL není ve výčtu** [V] README + storage/aws/README.md .
- **Sekvenování:** zápis (`Add`) se nejdřív drží v paměti; po dávce dostane trvalé číslo, ale **není čitelný**, dokud nedojde k integraci a publikaci kontrolního bodu; pořadí uvnitř dávky není zaručené; sekvenční pořadí dosáhnete jen blokováním dávky nebo velikostí dávky 1 [V] README. Časování publikace (`WithCheckpointInterval`, `WithCheckpointRepublishInterval`) a politika svědků (`WithWitnessPolicy`) jsou volby knihovny.
- **`posix-oneshot`:** příkazová utilita, která „integruje záznamy do logu uloženého jen jako soubory“, nedlouho žijící proces; log lze vystavit nginxem nebo i přes GitHub raw URL [V] https://raw.githubusercontent.com/transparency-dev/tessera/main/cmd/examples/posix-oneshot/README.md . **To přesně odpovídá minutové krátké úloze.**
- Výkon: čtení škáluje díky neměnným souborům (CDN, objektové úložiště) [V] docs/performance.md.
- Trillian v1 je nadále používán v produkci; nové ekosystémy mají zvážit Tessera [V] README.

**C2SP specifikace** (editorské kopie v repozitáři C2SP, čteno 13. 12. 2026) [V] https://raw.githubusercontent.com/C2SP/C2SP/main/ :
- **tlog-tiles**: log jako **konečná množina statických zdrojů** přes HTTP GET (`/checkpoint`, dlaždice stromu, `tile/entries/<N>` svazky záznamů); kryptografie podle RFC 6962, SHA-256; zdroje nesmí vracet přesměrování; logy smí mít více URL prefixů; svazky záznamů jsou dlouho cachovatelné. Obsahuje oddíl **Pruning**: log má „minimum index“; může odmítat dlaždice a svazky, jejichž konec je pod minimem; **pruning je jen odříznutí předpony** a zachovává indexy a hashe stromu; má se provádět odpíráním HTTP požadavků, ne mazáním ze storage; **bez definované retenční politiky se nesmí pruningovat (minimum index musí být 0)**. Entry bundle je posloupnost záznamů s prefixem délky; záznam je libovolná sekvence bajtů.
- **tlog-witness**: synchronní HTTP protokol, `POST add-checkpoint` s kontrolním bodem, **starou velikostí a konzistenčním důkazem**; svědek si pro každý log pamatuje **jen poslední ověřený kontrolní bod**; při neshodě staré velikosti vrací 409; **navrženo i pro „bezserverové“ logy**; svědek podepisuje časově označený kosignatur; volitelně `sign-subtree` pro podstromy. Nemá autentizaci požadavků kromě podpisu kontrolního bodu. Pro svědky za NATem existuje „bastion“.
- **tlog-checkpoint** (v1.1.0) a **tlog-cosignature** (v1.1.0): podpisy Ed25519 pro log a kosignatury; **popis ML-DSA-44 kosignatur** v checkpoint specifikaci. **tlog-mirror**: protokol pro zrcadla logů (kopírují obsah a dlaždice).
- Svědek ověřuje jen **konzistenci stromu**, nikoli obsah záznamů [V] tlog-witness.

**Svědci a kdo je provozuje**
- **Witness Network** (witness-network.org): komunitní síť svědků; pro připojení logu nebo svědka je nutné **schválení komunitními správci**; ostatní podrobnosti (seznam, počet, provozovatelé) jsem **nezískal** [V-cache] https://witness-network.org/ ; repozitář `transparency-dev/witness-network` má stav „Work in progress“ [V]. Software svědka: `transparency-dev/witness` (OmniWitness, Docker) [V].
- **ArmoredWitness** (zařízení pro svědky): repozitář „sunsetting“, **bude archivován začátkem 2027**, aktivní svědčení přešlo na Witness Network [V] https://raw.githubusercontent.com/transparency-dev/armored-witness/main/README.md .
- **Sigsum**: log podepsaných kontrolních součtů (zapisuje se **hash veřejného klíče a kontrolní součet**, ne obsah souboru), politika s **kvórem svědků** (v příkladu 3 svědci, stačí 2), ověření důkazu **offline**; nástroje **v0.14.1**; stránka getting-started používá testovací log a testovací svědky a **neříká nic o produkční připravenosti** [V-cache] https://www.sigsum.org/getting-started/ . Hlavní repozitář leží na Git serveru Sigsum (nedostupný ze sandboxu); GitHub jej neobsahuje.
- Provozovatele svědků mimo ArmoredWitness a Sigsum test **nepodařilo se ověřit**.

### Fyzické mazání a neměnný log
- Merkleho strom nelze měnit a **pruning smí jen odříznout začátek** (viz výše). Mazání záznamů „uprostřed“ proto v logu není možné ani standardizované.
- **Řešení: log obsahuje jen otisky.** Obsah se maže mimo log; log dál dokazuje, že otisk existoval. Sigsum je důkaz, že tento model (jen kontrolní součty) je v praxi použitý, ovšem pro jiný účel (podepsané artefakty), ne pro osobní data [V-cache].
- **Solení:** otisk předvídatelného nebo krátkého obsahu lze uhodnout; sůl uložená jen u obsahu a smazaná spolu s ním činí otisk nezpětně nespojitelným s obsahem (návrhová úvaha). Nepodařilo se ověřit právní posouzení, zda takový otisk je „osobní údaj“ po smazání obsahu.
- **Metadata zůstávají**: čas zápisu, pořadí a velikost logu. Log neobsahuje autora, ale objevuje se v něm klíč, pokud jej do listu dáme; proto listy doporučuji bez identifikace.

### Alternativy
- **Trillian v1** (dosluhující ekosystém, vyžaduje server a databázi).
- **Vlastní generátor tlog-tiles** (specifikace je krátká a formát je statický); náročné je správně implementovat kryptografii a svědky, proto doporučuji Tessera.
- **Sigsum** pro menší, jednoduché použití „log kontrolních součtů s politikou svědků“; pro náš případ je to užitečný vzor (a nástroje pro ověření politiky), ale specifický formát není tlog-tiles v pravém slova smyslu: **neověřeno, zda Sigsum používá C2SP formáty** (text stránky to neříká).

### Co chybí vůči návrhu
1. **S3-only Tessera bez databáze** (bez MySQL) neexistuje; jednorázový POSIX běh + synchronizace do 2 ze 3 úložišť je naše lepidlo.
2. **Svědci**: veřejný seznam provozovatelů neověřen; nutné smluvní zajištění.
3. **Latence svědčení**: `add-checkpoint` je synchronní; minutová úloha musí na svědky počkat nebo publikovat po jednom kontrolním bodu zpoždění (návrh).
4. **Vazba logu na MLS stav epochy** (kap. 2): vlastní návrh.
5. **Právní stránka** otisku po smazání obsahu.

### Rizika
- Konzistenční chyba při souběžném běhu dvou minutových úloh (nutný zámek/lease; v zdrojích není popsáno pro objektové úložiště).
- Ztráta nebo kompromitace klíče logu; svědci musí vědět, jak se klíč rotuje.
- Svědci jsou závislí na dobré vůli komunity; ArmoredWitness končí.

### Zdroje
- https://raw.githubusercontent.com/transparency-dev/tessera/main/README.md, storage/aws/README.md, storage/posix/README.md, cmd/examples/posix-oneshot/README.md, docs/performance.md, go.mod ; https://proxy.golang.org/github.com/transparency-dev/tessera/@v/list
- https://raw.githubusercontent.com/C2SP/C2SP/main/tlog-tiles.md, tlog-witness.md, tlog-checkpoint.md, tlog-cosignature.md, tlog-mirror.md
- https://raw.githubusercontent.com/transparency-dev/witness/main/README.md ; https://raw.githubusercontent.com/transparency-dev/witness-network/main/README.md ; https://raw.githubusercontent.com/transparency-dev/armored-witness/main/README.md ; https://witness-network.org/
- https://www.sigsum.org/getting-started/

---

## Kapitola 6. Abstrakce úložiště

### Doporučení pro demo
**Jedno S3 kompatibilní úložiště** (Hetzner Object Storage nebo Storj) přes **OpenDAL** (Python/Node.js/Rust podle jazyka serveru), plus obyčejné HTTP pro čtení. Záznamy sbalit do **minutových svazků** (ne jeden objekt na záznam, viz poplatky za minimální velikost). Expirace se řeší úlohou (Storj S3 nemá lifecycle).

### Doporučení pro ostrý provoz
- **Dvě až tři nezávislá úložiště různých provozovatelů** (např. Hetzner Object Storage v EU + Storj + třetí) a **vlastní tenká vrstva pro zápis do 2 ze 3** nad OpenDAL (OpenDAL replikaci nenabízí, viz Stav). Úloha je idempotentní; objekty jsou adresovány obsahem (kap. 5); záznam je „zapsán“, až když potvrdí dvě úložiště.
- **Studená kopie s Object Lock**: **jen šifrovaný obsah** s klíčem, jehož smazání po expiraci umožní „crypto-shredding“, protože zámek ve režimu compliance zabrání fyzickému smazání. Object Lock je podporován u **Storj** (governance, compliance, legal hold), **Hetzner** (object locking) a **Scaleway**.
- **Expirace**: Hetzner nabízí „object expiry“; Storj S3 nemá lifecycle; vždy mít vlastní úlohu, která smaže a ověří smazání ve všech kopiích.
- **Čtení bez serveru**: Storj S3 brána nemá `PutBucketWebsite`, CORS ani `PutPublicAccessBlock` (označeno „No“); pro veřejné čtení je třeba jiné řešení (sdílení odkazem Storj nebo CDN před objektovým úložištěm) – **nepodařilo se ověřit**, jak přesně se dá veřejně číst z Storj bez vlastního serveru.

### Stav (ke 13. 12. 2026)

**OpenDAL** [V] https://raw.githubusercontent.com/apache/opendal/main/README.md a core/Cargo.toml, crates.io, npm, PyPI:
- Apache OpenDAL, jádro v Rustu **0.60.0** (8. 12. 2026, `rust-version 1.95`); vazby mají **vlastní čísla verzí**: Python (PyPI) **0.48.0**, Node.js (npm `opendal`) **0.50.0** (8. 12. 2026). Licence Apache-2.0.
- Jazyky: Rust, Python, Node.js, Java, Go, Ruby, C, C++; další: .NET, D, Dart, Haskell, Lua, OCaml, PHP, Swift, Zig.
- „50+“ služeb: S3, GCS, Azure Blob, OSS, COS, OBS, B2, Swift, `http` (čtení), `webdav`, `sftp`, `fs`, `ipfs`, databáze, KV. V seznamu funkcí jádra jsou **aliasy** `storj`, `hetzner`, `r2`, `scaleway`, `ovhcloud`, `exoscale`, `ionos`, `garage`, `minio`, `ceph-rgw`, `seaweedfs` (všechny nad S3 backendem).
- Vrstvy: Retry, Timeout, ConcurrentLimit, Throttle, Logging, Tracing, Metrics, Prometheus, OtelMetrics, MimeGuess, Route, Foyer a další. **Replikační vrstva „zapiš do N“ v seznamu není.**
- Podmíněné zápisy (if-none-match) jsou v textu README zmíněny jako „conditional operations“; **podporu u jednotlivých služeb (Storj, Hetzner) jsem neověřil**, takže **zámek přes podmíněný zápis nelze předpokládat**.
- Používají ho např. Databend, GreptimeDB, Dify (dle README).

**Storj** [V] zdrojový text docs https://raw.githubusercontent.com/storj/docs/main/app/%28docs%29/dcs/pricing/simplified/page.md (poslední aktualizace 15. 7. 2026):
- Od 1. 7. 2026 „Simplified pricing“: **Standard 7 USD/TB/měsíc**, **Advanced 10 USD/TB/měsíc** (region, rezidence dat), **egress 7 USD/TB** v obou, **bez poplatků za segmenty** (zdroj „eliminate segment fees“ v přehledu cen), **minimální velikost objektu 50 kB** (menší se účtuje jako 50 kB), **minimální doba uložení 30 dní** (dřívější smazání se účtuje za celý měsíc), **minimální měsíční poplatek 5 USD**, zaokrouhlování na GB po tarifu. Zákazníci z EU museli výslovně potvrdit nový ceník do 30. 7. 2026 jinak byl účet zmrazen a data smazána do 45 dnů [V text zdroje].
- S3 brána (Gateway) [V] https://raw.githubusercontent.com/storj/docs/main/app/%28docs%29/dcs/api/s3/s3-compatibility/page.md : PutObject, DeleteObjects, multipart, CopyObject plně; ListObjectsV2 částečně; **žádný** bucket lifecycle, CORS, website, public access block; tagging ano. **Object Lock** podporován (governance, compliance, legal hold; doba ve dnech nebo letech) [V] .../api/s3/object-lock/page.md.

**Hetzner Object Storage** [V-cache] https://www.hetzner.com/storage/object-storage/ (shrnutí uložené kopie z 13. 12. 2026) a https://docs.hetzner.com/storage/object-storage/overview (změněno 23. 9. 2024):
- **6,49 EUR/měsíc** základ (hodinově 0,0104 EUR, strop), zahrnuje **1 TB uložení a 1 TB egressu**; navíc **0,0087 EUR za TB-hodinu** (cca 6,47 EUR/TB/měsíc) a **1,00 EUR/TB egressu**; ingress, provoz v zóně eu-central a S3 volání zdarma; ceny bez DPH.
- Lokality Falkenstein, Nuremberg, Helsinki; limity: 100 TB na bucket, 50 milionů objektů na bucket, 5 TB na objekt; **minimální účtovaná velikost 64 kB**.
- Funkce: **object lock, versioning, object expiry** (uvedeno na stránce produktu; dokumentace „overview“ je nezmiňuje, **podrobné chování neověřeno**).

**Cloudflare R2** [V] https://raw.githubusercontent.com/cloudflare/cloudflare-docs/production/src/content/docs/r2/pricing.mdx :
- Standard **0,0185 USD/GB/měsíc** pro nové předplatné od 1. 1. 2027 (stávající 0,015 USD do 15. 3. 2027), Infrequent Access 0,01 USD/GB; **Class A 4,50 USD/milion**, **Class B 0,36 USD/milion**; **egress zdarma**; zdarma 10 GB, 1 milion Class A a 10 milionů Class B měsíčně. Object Lock: soubor dokumentace na očekávané cestě nenalezen (**nepodařilo se ověřit**).

**Scaleway Object Storage** [V] https://raw.githubusercontent.com/scaleway/docs-content/main/pages/object-storage/faq.mdx a data-protection/object-lock.mdx (validace 21. 5. 2026): regiony fr-par, nl-ams, pl-waw; versioning, lifecycle pravidla, **object lock** (compliance a governance, legal hold), 90denní zkušební doba 750 GB. **Ceny jsem nezískal** (ceník dostupný jen přes web, nástroj byl vyčerpán).

**Orientační výpočet nákladů, 20 000 obyvatel** (předpoklady jsou moje, ne ze zdroje):
- 8 000 aktivních účtů (40 % obyvatel); měsíčně 20 textových záznamů po 1,5 kB (podepsaných), 4 fotky po 1,5 MB (zmenšené), 0,5 krátkého videa po 20 MB (cca 15 s). Přírůstek **zhruba 128 GB měsíčně** (z toho 80 GB video, 48 GB fotky, 0,24 GB text).
- Dvě varianty uložení: **12 měsíců = cca 1,54 TB** a **90 dní (expirace) = cca 0,38 TB**. Čtení: 1 TB egressu měsíčně z primárního úložiště (zbytek přes CDN).
- **Počet objektů** při 1 objektu na záznam za 12 měsíců = 1,92 milionu; Storj by fakturoval 50 kB za objekt = 96 GB místo skutečných 2,9 GB (rozdíl cca 0,66 USD měsíčně), Hetzner 64 kB. Doporučení svazků proto vychází z provozní jednoduchosti a počtu PUT, ne z ceny.

| Varianta (jedna kopie) | 12 měsíců (1,54 TB, 1 TB egress) | 90 dní (0,38 TB, 1 TB egress) |
|---|---|---|
| Storj Standard | 10,77 USD uložení + 7 USD egress = **17,77 USD** | 2,69 + 7 = 9,69 USD (nad minimum 5 USD) |
| Hetzner | 6,49 + 0,54 TB × 6,47 = **9,98 EUR** (egress v 1 TB zahrnut) | **6,49 EUR** |
| Cloudflare R2 | 1 540 GB × 0,0185 = **28,47 USD** (+ operace, egress zdarma) | 7,12 USD |

- **Dvě kopie (zápis do 2 ze 3)** zhruba sečíst: např. Hetzner + Storj ≈ **28 až 30 měsíčně** (ve dvou měnách, bez DPH, při 12měsíční retenci), případně ≈ 16 měsíčně při 90denní expiraci. Ceny jsou řádově desítky eur měsíčně; **dominantní položkou je video**. Přesnost: ± 50 % kvůli předpokladům. Scaleway nevyčísleno.
- Poznámka: R2 operace při 200 000 zápisech (Class A) měsíčně = 0,90 USD; čtení řádově jednotky USD podle návštěvnosti.

### Alternativy
- **Přímé SDK S3** (např. AWS SDK) místo OpenDAL: stejné chování, méně služeb mimo S3; OpenDAL přidává HTTP, SFTP, WebDAV a jednotné chyby.
- **rclone** pro synchronizaci kopií (mimo knihovnu): pomocný nástroj, v tomto kole neověřen.
- Backblaze B2, OVHcloud, Exoscale, IONOS, Scaleway: v OpenDAL jako aliasy; ceny **nepodařilo se ověřit** (Backblaze, OVH, IONOS, Exoscale ceníky nedostupné).

### Co chybí vůči návrhu
1. **Zápis do 2 ze 3** a oprava rozpadu (reconciliation): žádná knihovna neřeší.
2. **Atomičnost / zámek**: bez ověřených podmíněných zápisů není známa bezpečná „lease“ pro minutovou úlohu; nutný jiný mechanismus (např. verzování + kontrola, nebo sekvenční číslo kontrolního bodu).
3. **Veřejné čtení ze Storj** bez vlastního serveru nebylo ověřeno.
4. **Object Lock vs mazání**: crypto-shredding (kap. 1 kola 1).
5. **Minimální doba uložení u Storj 30 dní**: u záznamů s expirací kratší než 30 dní se platí celý měsíc.

### Rizika
- Cenové změny (Storj změnil model 1. 7. 2026, R2 mění cenu od 1. 1. 2027); nutná kontrola ceníků před rozpočtem.
- Podmínky Storj pro EU (nutné potvrzení nových podmínek) ukazují riziko zmrazení účtu při přehlédnutí oznámení.
- Doba mazání v Object Lock compliance nelze zkrátit.

### Zdroje
- https://raw.githubusercontent.com/apache/opendal/main/README.md ; https://raw.githubusercontent.com/apache/opendal/main/core/Cargo.toml ; https://crates.io/api/v1/crates/opendal ; https://registry.npmjs.org/opendal ; https://pypi.org/pypi/opendal/json
- https://raw.githubusercontent.com/storj/docs/main/app/%28docs%29/dcs/pricing/simplified/page.md ; …/dcs/api/s3/s3-compatibility/page.md ; …/dcs/api/s3/object-lock/page.md
- https://www.hetzner.com/storage/object-storage/ ; https://docs.hetzner.com/storage/object-storage/overview
- https://raw.githubusercontent.com/cloudflare/cloudflare-docs/production/src/content/docs/r2/pricing.mdx
- https://raw.githubusercontent.com/scaleway/docs-content/main/pages/object-storage/faq.mdx

---

## Kapitola 7. Výpočet na vyžádání nezávislý na poskytovateli

### Doporučení pro demo
**Plánovaná úloha v kontejneru** u poskytovatele s minutovou frekvencí zdarma nebo skoro zdarma: **Scaleway Serverless Jobs** (cron každou minutu, bezplatný limit) nebo **Azure Container Apps Jobs** (`*/1 * * * *` v dokumentaci, bezplatný limit 180 000 vCPU-s měsíčně). Pro rychlé vyzkoušení lokálně: Kubernetes CronJob.

### Doporučení pro ostrý provoz
- **OCI kontejner** s jedním krokem „načti stav, sekvenuj, podepiš, zapiš, skonči“; všechna konfigurace v proměnných prostředí; **žádný stav v kontejneru** (stav jen v objektovém úložišti).
- **Úloha idempotentní a „alespoň jednou“**: Kubernetes dokumentace i Azure jobs výslovně upozorňují na opakované nebo vynechané běhy (viz níže).
- **Plánovač oddělit od výpočtu**, aby se dal zaměnit: plánovač jen zavolá „spusť úlohu“ (Cloud Scheduler → Cloud Run Jobs, EventBridge Scheduler → Fargate/ECS, vestavěný cron u Scaleway/Azure, CronJob u Kubernetes). **Nemít jediného poskytovatele**: nasadit stejný obraz ve dvou prostředích (primární + záložní) s rozdílnou minutou nebo uzamčením.
- **WASM runtime** zůstává možností, v tomto kole neověřen.

### Stav (ke 13. 12. 2026)

| Služba | Plánování po minutě | Konkrétní limity z dokumentace | Zdroj |
|---|---|---|---|
| **Google Cloud Run Jobs + Cloud Scheduler** | Cloud Scheduler volá `:run` endpoint na cron plán; stránka **nestanoví minimální frekvenci** (příklady `0 12 * * *`, `*/8 * * * *`) | Cloud Run jobs: **max timeout úlohy 168 hodin**, max 10 000 úloh v jedné jobě, max 10 opakování, 1 000 jobů na projekt a region, **Job Run API 180 volání za 60 s na region**, max 8 vCPU a 32 GiB na instanci, startup timeout 4 min | [V-cache] docs.cloud.google.com/run/docs/execute/jobs-on-schedule a /run/quotas |
| **AWS EventBridge Scheduler (+ ECS Fargate)** | cron s nejmenším polem **minuty (0 až 59)**, jednominutové rozlišení; **spuštění v rámci 60 s od plánovaného času** (bez „flexible time window“) | Fargate limity a ceny: **nepodařilo se ověřit** | [V-cache] docs.aws.amazon.com/scheduler/latest/UserGuide/schedule-types.html |
| **Azure Container Apps Jobs** | cron v UTC, pole minut; dokumentace obsahuje příklad **`*/1 * * * *` (každou minutu)** | `replicaTimeout` (v příkladech 1 800 s), `parallelism`, `replicaRetryLimit`; **údržba platformy může přerušit běh, doporučeno retry ≥ 1 a „at-least-once“**; účtování po sekundách (vCPU-s, GiB-s); **zdarma prvních 180 000 vCPU-s a 360 000 GiB-s měsíčně na předplatné**; ceny sazeb jsou na samostatné stránce (nepodařilo se získat) | [V] raw MicrosoftDocs/azure-docs articles/container-apps jobs.md, billing.md |
| **Scaleway Serverless Jobs** | cron „**každou minutu až jednou ročně**“, časové pásmo nastavitelné | Účtování podle vCPU a paměti za sekundu; ceny v dokumentaci (validace 24. 9. 2025): **0,0000100 EUR/vCPU-s a 0,0000020 EUR/GB-s**, **zdarma 200 000 vCPU-s a 400 000 GB-s měsíčně**; bez VPC integrace (v dokumentaci „under development“) | [V] raw scaleway/docs-content serverless-jobs faq.mdx a macros cron-schedules.mdx |
| **Fly.io Machines** | `fly machine run --schedule` podporuje **jen hodinově, denně, týdně a měsíčně** | `shared-cpu-1x` 256 MB 2,19 USD/měsíc při běhu celý měsíc, účtováno po sekundách; zastavený stroj 0,15 USD/GB/měsíc rootfs; minutu lze dosáhnout jen vlastním spouštěčem (Machines API) nebo trvale běžícím strojem | [V] raw superfly/docs flyctl/cmd/fly_machine_run.mdx, about/pricing.mdx |
| **Kubernetes CronJob** | pole minut; příklad „každou minutu“ | CronJob vytvoří Job „přibližně jednou“ na čas plánu; úlohy mají být **idempotentní**; ovladač kontroluje každých 10 s; `startingDeadlineSeconds` < 10 s může způsobit vynechání; při více než 100 zmeškaných bězích hlásí chybu | [V] raw kubernetes/website cron-jobs.md |
| **GitHub Actions `schedule`** | **nejkratší interval 5 minut**; může být zpožděn při vysoké zátěži (zejména na začátku hodiny); „některé úlohy mohou být zahozeny“; u veřejného repozitáře se plán po 60 dnech bez aktivity vypne | – | [V] raw github/docs `events-that-trigger-workflows.md` a reusables |
| **Cloudflare Workers Cron Triggers** | cron s minutou, příklad „každou minutu“; UTC; změny plánu se šíří až 15 min | Nejde o OCI kontejner (Worker), ne přenositelné | [V] raw cloudflare-docs `workers/configuration/cron-triggers.mdx` |

**Co je přenositelné:** OCI obraz + proměnné prostředí + stav v objektovém úložišti. **Není přenositelné:** plánovač (každý poskytovatel má vlastní), identita a oprávnění (IAM), kontrola souběhu a síť (např. Scaleway Jobs bez VPC). Plánovače jsou rozhraní „spusť úlohu“, proto je rozumné je oddělit.

**Hrubý odhad měsíční ceny minutové úlohy** (43 200 běhů za 30 dní; předpoklady moje):

| Konfigurace | vCPU-s | GiB-s | Scaleway | Azure Container Apps |
|---|---|---|---|---|
| 0,25 vCPU, 0,5 GB, 8 s/běh (start + práce) | 86 400 | 172 800 | **0 EUR** (pod bezplatnými 200 000 vCPU-s a 400 000 GB-s) | **v bezplatných limitech** (pod 180 000 vCPU-s a 360 000 GiB-s) |
| 1 vCPU, 2 GB, 20 s/běh | 864 000 | 1 728 000 | cca **9,30 EUR** (664 000 × 0,00001 + 1 328 000 × 0,000002) | nad bezplatný limit; **sazba nezískána** |

- Cloud Run + Cloud Scheduler a Fargate: **cenu nepodařilo se ověřit** (nenačteny ceníky). Fly.io při 8 s/běh na stroji 256 MB: 43 200 × 8 s × (2,19 USD / 2 592 000 s) ≈ **0,29 USD měsíčně**, ale bez nativního minutového plánu.
- Trvale běžící malý stroj (VPS) je alternativa; cenu jsem neověřil.
- Studený start (stahování obrazu, spuštění) typicky zabere sekundy; **konkrétní hodnoty u poskytovatelů jsem neměřil**. Pro minutový cyklus je potřeba kontrolovat, aby běh netrval déle než minutu, jinak se překrývají (Kubernetes `concurrencyPolicy`, u ostatních vlastní zámek).

### Alternativy
- **Vlastní VPS s cronem/systemd časovačem**: nejjednodušší, ale „pronajatá úloha“ je tam trvalý server.
- **Knative, Nomad, GitHub Actions s delším intervalem** (5 min): v tomto kole bez měření.
- **WASM (Wasmtime/WASI)**: nepodařilo se ověřit.

### Co chybí vůči návrhu
1. **Měření skutečné latence a nákladů** u kandidátů (studený start, zpoždění plánovače).
2. **Zámek proti souběhu** při nepřesném plánovači (viz kap. 6).
3. **Ceny Cloud Run a Fargate**.
4. **Třetí nezávislý poskytovatel** s ověřenou minutovou frekvencí.

### Rizika
- Plánovač může minutu vynechat nebo opozdit (AWS: až 60 s, K8s: „přibližně jednou“, GitHub: zahazování).
- Ceník Scaleway v dokumentaci pochází z roku 2025 (validace 24. 9. 2025); je třeba ověřit na webu.
- Přerušení úlohy údržbou platformy (Azure) vyžaduje idempotenci.

### Zdroje
- https://docs.cloud.google.com/run/docs/execute/jobs-on-schedule ; https://docs.cloud.google.com/run/quotas
- https://docs.aws.amazon.com/scheduler/latest/UserGuide/schedule-types.html
- https://raw.githubusercontent.com/MicrosoftDocs/azure-docs/main/articles/container-apps/jobs.md ; …/billing.md
- https://raw.githubusercontent.com/scaleway/docs-content/main/pages/serverless-jobs/faq.mdx ; …/macros/general/cron-schedules.mdx
- https://raw.githubusercontent.com/superfly/docs/main/flyctl/cmd/fly_machine_run.mdx ; …/about/pricing.mdx
- https://raw.githubusercontent.com/kubernetes/website/main/content/en/docs/concepts/workloads/controllers/cron-jobs.md
- https://raw.githubusercontent.com/github/docs/main/content/actions/reference/workflows-and-actions/events-that-trigger-workflows.md ; https://raw.githubusercontent.com/github/docs/main/data/reusables/repositories/actions-scheduled-workflow-example.md
- https://raw.githubusercontent.com/cloudflare/cloudflare-docs/production/src/content/docs/workers/configuration/cron-triggers.mdx

---

## Co se oproti prvnímu kolu změnilo

1. **Spaces**: kolo 1 mělo „alfa, nešifruje“ a titulek o betě. Nyní **[V]: veřejná beta od 1. 12. 2026, přes 1300 PDS zapnuto, ale oficiální dokumentace výslovně říká, že data nejsou šifrována a nedávají kryptografickou důvěrnost**. Úplná specifikace na webu zatím chybí (odkaz na „proposal 0016“). Závěr „Spaces nenahrazují MLS“ platí a je nyní doložen primárním zdrojem.
2. **IETF skupina** se jmenuje **ATP**, ne „atproto“; odkaz v kole 1 byl nesprávný. Rozsah (MST, firehose, AT URI, rozlišování identifikátorů) je potvrzen z textu oznámení; zápis IETF 126 stále nečten.
3. **did:plc**: kolo 1 mělo „švýcarský spolek jen z titulku“. Nyní: blog z 19. 9. 2025 oznamuje švýcarský spolek a **README did-method-plc uvádí, že v roce 2026 byla založena PLC Organization (plcred.org)**; členové a pravidla neověřeni.
4. **Podpis zařízením a PDS**: kolo 1 počítalo s „referenčním PDS + lexikony“. Nově je ověřeno, že **PDS drží stav účtu v SQLite a jen bloby jdou do S3**, což je v rozporu s požadavkem „zápis do 2 ze 3 úložišť“; kolo 1 to nezdůraznilo. Nově je také ověřeno, že **PDS 0.7.0 (11. 12. 2026) umí předpodepsané URL pro bloby ze S3**, a že **repozitář neuchovává historii ani náhrobek smazaného záznamu, ale firehose a zrcadla ano**.
5. **Statický CAR export**: kolo 1 „CAR je souborový formát [P]“. Nyní [V]: specifikace sync **výslovně připouští zrcadla s rychlým respektováním smazání (sekundy až minuty) a nedoporučuje veřejné hromadné snímky**; klient ze statiky stále neexistuje (nepodařilo se ověřit).
6. **Postkvantový atproto**: nová informace (4. 12. 2026) – ECDSA bude nahrazeno ML-DSA, bez termínu; netýká se MST.
7. **MLS knihovny**: kolo 1 mělo OpenMLS bez verze a mls-rs „nedostupný“. Nyní: OpenMLS 0.9.2 (stabilní) a 0.10.0-rc.2, MIT, WASM je „experiment“; **mls-rs 0.58.1, Apache-2.0 nebo MIT, bez auditu**; **ts-mls 2.0.0 (TypeScript, MIT) je nový kandidát**, doporučený pro demo; Wire CoreCrypto 11.0.7 je GPL-3.0.
8. **PQ draft**: kolo 1 uvádělo `-06` (21. 7. 2026). Nyní [V]: **OpenMLS už cílí na kódy z `-08`**, takže draft je aktuálně nejméně v -08; kódy sad 0x0010 až 0x0017 a 0x0020 až 0x0022; stále není RFC.
9. **Produkce MLS**: z [P] na [V] pro Wire, Discord DAVE, Apple/Google RCS (GSMA UP 3.0); Webex neověřen.
10. **Tessera**: kolo 1 „verze neověřena“. Nyní **v1.0.4 (16. 7. 2026)**, ovladače jen GCP, AWS, POSIX; S3 kompatibilní jen přes ovladač AWS s MySQL; **`posix-oneshot` odpovídá minutové úloze**.
11. **C2SP**: nově [V]: tlog-tiles má **pruning jen předpony** a zakazuje pruning bez retenční politiky; tlog-witness je navržen i pro bezserverové logy; ML-DSA-44 kosignatury jsou popsány. **ArmoredWitness končí začátkem 2027**; Witness Network vyžaduje schválení komunitními správci.
12. **Storj**: potvrzeno 7/10 USD/TB, egress 7 USD/TB a minimum 5 USD, **nově** minimální velikost objektu 50 kB, minimální doba uložení 30 dní a **bez poplatků za segment**; Object Lock je podporován; S3 brána nemá lifecycle, CORS ani website.
13. **Ceny dalších úložišť**: nově Hetzner (6,49 EUR s 1 TB, object lock, versioning, expiry) a R2 (0,0185 USD/GB od 1. 1. 2027, egress zdarma). Orientační výpočet pro 20 000 obyvatel doplněn (kolo 1 ho nemělo).
14. **Plánovače**: nově [V] limity a minutová granularita u Google, AWS, Azure, Scaleway, Fly, Kubernetes, GitHub a Cloudflare. **GitHub Actions: minimum 5 minut, zpoždění, zahazování a vypnutí po 60 dnech**; **Fly.io `--schedule` jen hodinově až měsíčně**.
15. **Kubernetes CronJob**: kolo 1 uvádělo „rozlišení minuty“ jen z paměti; nyní [V] a doplněno, že Job vzniká „přibližně jednou“ za plán (úlohy mají být idempotentní) a ovladač kontroluje každých 10 s.

---

## Stále neověřeno

**Protokol a atproto**
- Obsah zápisu IETF 126 (ATP) a existence jakéhokoli RFC pro atproto (datatracker.ietf.org, rfc-editor.org nedostupné ze sandboxu).
- Složení a pravidla PLC Organization; zda je to totéž co švýcarský spolek z blogu.
- Technická specifikace feed generátorů a aktuální stav Ozone (číslo verze neuvedeno v `package.json`).
- Úplná specifikace Spaces (web odkazuje na „proposal 0016“, který jsem nečetl); chování mazání u Spaces mimo `delete` záznamu.
- Provozní nároky PDS pro 20 000 účtů; zralost komunitních PDS (Tranquil, Cocoon).
- Existence statického klienta pro CAR; obsah Hubble a PLC read replicas (jen titulky).
- Znění celého atproto Spaces proposal a zda bude Spaces šifrování doplněno.
- Android verze Germ (jen titulek The Register z 20. 11. 2026).
- ActivityPub, Matrix, Solid, Iroh, Willow, p2panda: kolo 2 je neověřovalo.

**MLS**
- Nezávislé audity OpenMLS, mls-rs, `ts-mls` (README audit neuvádí; kromě mls-rs a `ts-mls`, které to výslovně potvrzují jako „neauditováno“).
- Číslo RFC architektury (9750) z primárního zdroje; datum draftů -07 a -08 `draft-ietf-mls-pq-ciphersuites`.
- Cisco Webex a další produkční uživatelé MLS.
- Padding zpráv v knihovnách; konkrétní standard pro skrytí metadat ve veřejném úložišti.
- Právní kompatibilita GPL-3.0 (Wire CoreCrypto) s AGPL.
- Výkon MLS u institucí o stovkách členů.

**Transparentní log**
- Seznam provozovatelů svědků a počet svědků ve Witness Network; zda Sigsum používá C2SP formáty; produkční stav Sigsum.
- Právní posouzení solených otisků po smazání obsahu.
- Chování Tessera POSIX ovladače při synchronizaci do objektových úložišť (souběh).

**Úložiště**
- Podmíněné zápisy (if-none-match) u Storj a Hetzner, bezpečný zámek přes ně.
- Veřejné čtení ze Storj bez vlastního serveru; Object Lock v R2; podrobné chování Hetzner object lock a expiry.
- Ceny Scaleway, Backblaze B2, OVHcloud, Exoscale, IONOS.
- Ceny po 1. 1. 2027 u R2 pro stávající zákazníky jen podle textu dokumentace.

**Výpočet**
- Ceny Cloud Run, Cloud Scheduler, Fargate, Azure (sazby za vCPU-s a GiB-s).
- Studený start a zpoždění plánovačů v praxi (neměřeno).
- WASM runtime (Wasmtime/WASI) jako přenosný výpočet.
- Cena trvale běžícího malého VPS jako alternativy.

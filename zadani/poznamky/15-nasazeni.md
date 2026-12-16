# Poznámky k balíku 15 Nasazení

Stav k 16. 12. 2026. Nikde se nenasazovalo, nezakládal se žádný účet. Docker v prostředí, kde balík vznikal, **nebyl** (klient `docker` je, démon neběží), takže Dockerfile ani obraz se tady nesestavil. Sestaví a otestuje je až krok `image` v GitHub Actions.

## Otázky na zadavatele

### 1. Který hosting? (rozhodnout)

Podmínky ze zadání: evropské datové centrum, HTTPS, bez uspávání v den prezentace, nic, co brání stěhování. Všechny tři možnosti spouštějí tentýž Dockerfile, s jedním svazkem na `/data`. Ceny jsem četl 16. 12. 2026 z cenových stránek poskytovatelů (odkazy níže), jsou bez DPH, pokud není uvedeno jinak, a mění se.

| | A. VPS u Hetzneru + Caddy | B. Fly.io | C. Railway |
|---|---|---|---|
| Cena za měsíc | CX23 (2 vCPU, 4 GB, 40 GB) 5,49 € (5,99 € s IPv4), s českou DPH asi 7,25 €. Pokud CX není k mání: CPX22 asi 20 € | stroj shared-cpu-1x 1 GB 5,70 USD + svazek 3 GB 0,45 USD, sdílená IPv4 zdarma (vlastní 2 USD): asi 6 USD | předplatné Hobby 5 USD (v něm 5 USD využití); zdroje: RAM 10 USD/GB, CPU 20 USD/vCPU, svazek 0,15 USD/GB. Odhad za 1 GB a čtvrtinu CPU je kolem 15 USD (odhad, ne nabídka) |
| Datové centrum v EU | Falkenstein, Norimberk (Německo), Helsinki | Frankfurt (`fra`) | EU West, Amsterdam (podle jejich ohlášení z února 2025, v dokumentaci cen oblasti nejsou, ověřit v nabídce) |
| HTTPS, HTTP/2 | Caddy z `compose.yaml` (certifikát sám, HTTP/2 i HTTP/3) | platforma | platforma |
| Uspávání | žádné | vypnuto v `fly.toml` (`auto_stop_machines = "off"`) | Hobby může služby uspávat jen při zapnuté volbě; ověřit při zřízení |
| Stěhování | nejsnazší: celý stroj je jen Docker | snadné: `fly.toml`, svazek se přenese zálohou | snadné: Dockerfile, svazek se přenese zálohou |
| Nasazení z `main` | SSH ve `deploy.yml` | `flyctl deploy` ve `deploy.yml` | sám z propojeného repozitáře |
| Co musí udělat zadavatel | založit účet a objednat server (5 minut), nasměrovat DNS záznam A, dodat mi přístup SSH (nebo ho nastavit v GitHubu podle [docs/provoz.md](../../docs/provoz.md)) | založit účet, `fly apps create`, `fly volumes create demo_data --region fra --size 3`, `fly secrets set ...`, nasměrovat DNS | založit účet, propojit repozitář, přidat svazek `/data`, nastavit proměnné, nasměrovat DNS |

**Pozor u Hetzneru.** Podle článků a podle stránky samotné byly levné plány CX a CAX od září do října 2026 u nich pro nové objednávky nedostupné („currently unavailable“, kapacita), stránka to ukazovala i 16. 12. Před rozhodnutím je třeba v konzoli zkusit objednávku. Pokud je nedostupný, vychází levněji Fly.io.

**Moje doporučení:** A (Hetzner VPS), pokud je k dostání: nejlevnější, nejpřenosnější, bez sdílené platformy, ale vyžaduje, aby někdo spravoval stroj (aktualizace systému). Pro „nechci spravovat stroj“ B. Rozhodnutí patří zadavateli.

Zdroje cen: [Hetzner](https://www.hetzner.com/cloud/cost-optimized), [Hetzner, přehled po zdražení](https://www.bitdoze.com/hetzner-cloud-cost-optimized-plans/), [Fly.io](https://fly.io/docs/about/pricing/), [Railway](https://docs.railway.com/pricing/plans), [Railway Amsterdam](https://railway.com/changelog/2025-02-14-railway-metal-amsterdam).

### 2. Doména a jméno

Zadání říká, že název a doménu vybírá zadavatel. Připraveno je tak, že adresa je jedno nastavení (`DEMO_DOMAIN`, resp. doména u platformy). Žádná adresa není v kódu. Potřebuju: jméno, kdo spravuje DNS.

### 3. Jak má vypadat přístup ke stavu pro přednášejícího?

Udělal jsem rozhraní `GET /api/ops/status` (zdraví, chyby, útrata za AI) s volitelným `PRESENTER_CODE`. Obrazovka v klientovi je v zadání balíku 14 (přednášející), proto jsem do klienta nesahal. Kód přednášejícího jsem vykládal jako druhý kód nad přístupovým (hlavička `X-Presenter-Code`); nevím, jestli má jít do stejného QR.

### 4. Noční reset

Vypínač `NIGHTLY_RESET=true` plus cron na hostiteli (`scripts/nightly-reset.sh`). Jde o reset i toho, co lidé vytvořili, proto je ve výchozím stavu vypnutý. Chce to zadavatel zapnout už před prvními pozvanými?

## Co je hotové a jak jsem to ověřil

Spuštěné zde (vždy proti sestavenému serveru, který jsem spustil na portu 5115 s vlastní složkou dat, mimo Docker):

- **Zátěž 30 telefonů** (`pnpm load`), server s naplněnou databází (`pnpm seed`, 2628 záznamů), klient i server na jednom stroji, bez sítě a bez HTTPS:
  - 60 s, zápis po asi 4 s na telefon, 20 % příspěvků s fotkou 400 kB: 453 příspěvků, 93 fotek. Zápis p50 5 ms, p95 9 ms, max 90 ms. Nahrání fotky p95 11 ms. Čtení p95 6 ms. Příspěvek dorazil ostatním telefonům živým spojením (13 137 doručení): p50 7 ms, p95 12 ms, max 93 ms. Nedoručeno 0, chyb 0, přerušených spojení 0.
  - Ostřejší: 45 s, zápis po asi vteřině na telefon: 1332 příspěvků, 263 fotek. Zápis p95 9 ms (max 26 ms), nahrání p95 15 ms (max 47 ms), čtení p95 6 ms, doručení p95 11 ms (max 36 ms). Chyb 0, nedoručeno 0.
  - Kritérium z brífu (bez chyb, zápis pod půl vteřiny) je splněné, **ale** na místním stroji. Wifi v zasedačce, mobilní sítě, HTTPS a slabší procesor hostingu to zhorší. Změřit znovu na ostrém místě (`pnpm load --url https://... --force`).
- **Kontrola uzavřenosti** (`pnpm check:closed --url ... --code ... --brute`): 23 kontrol prošlo. Bez kódu: všech 60 požadavků (4 metody × 15 adres rozhraní, včetně `/api/mcp`, `/api/files/...`, `/api/records/stream`, `/api/demo/seed`, `/api/ops/status`) vrací 401, vymyšlená cookie a vymyšlený Bearer nepustí, špatný kód nedá cookie, `.env`, `.git/config`, databáze, `keys.json`, průchod složkami vydají jen vstupní stránku, ve vstupní stránce a skriptech nejsou tajné hodnoty ani kód, zdrojové mapy se nevydávají, `X-Robots-Tag: noindex`, `robots.txt` zakazuje vše. S kódem se rozhraní i MCP otevře (kontrola tedy neprošla naprázdno). Po 10 špatných kódech server vrací 429. Kontrolu proti HTTPS adrese (HSTS, přesměrování, cookie `Secure`) jsem nezkoušel, nemám HTTPS adresu; kód je napsaný, na adrese s `https://` se zapne.
- **Záloha a obnova:** `pnpm backup` za běhu serveru (38,6 MB, 2628 záznamů, včetně fotek z load testu), `pnpm restore` do čisté složky, `PRAGMA integrity_check` ok, server nastartovaný z obnovené složky ukázal stejných 2628 záznamů a prošla ho kontrola uzavřenosti. Jednotkový test zálohy a obnovy (databáze, soubory, klíče, odložení staré složky) existuje.
- **Vstupní skript kontejneru** (`scripts/docker-entrypoint.sh`) jsem spustil bez Dockeru na prázdné složce: naplnil demo a nastartoval server. Syntaxi ostatních skriptů jsem ověřil `sh -n`; `shellcheck` ani `hadolint` tu nejsou.
- Jednotkové testy: limity požadavků, blokace špatných kódů, hlavičky, stav pro přednášejícího, záloha databáze, argumenty skriptů (`pnpm test`).

Nespuštěné a nevyzkoušené:

- **Dockerfile, `compose.yaml`, `.dockerignore`, `Caddyfile`, `fly.toml`, `deploy.yml`, krok `image` v CI.** Psané podle dokumentace, nikdy nespuštěné (žádný Docker, žádný přístup k GitHubu). Přepokládám, že první běh v Actions něco najde. Nejpravděpodobnější místa: `pnpm fetch` + `pnpm install --offline` v Dockerfile, vlastnictví svazku, délka kroku zátěže. Verze akcí v `deploy.yml` jsou stejné jako v `ci.yml`; v `image` a `audit` nepoužívám žádné nové akce, jen příkazy.
- Náhledové prostředí pro pull requesty: nedělal jsem, žádný hosting ho nedá bez práce navíc.
- Stěhování na druhý hosting a doba: nebylo kam. Postup je v [docs/provoz.md](../../docs/provoz.md) a tabulka na dobu je prázdná.
- Zkouška na telefonech: seznam je v docs/provoz.md, **nikdo ho neprošel**.
- Převzatý obsah v kontejneru (kopie `data/import` na svazek a `pnpm reset`) nevyzkoušen, jen logika bez kontejneru. Importér potřebuje prohlížeč, v obraze není, proto import běží na počítači člověka.
- S3 proti skutečnému poskytovateli (poznámka balíku 02): nevyzkoušeno, není bucket.
- Web Push (`VAPID_*`): nevyzkoušeno na zařízeních.
- Kontrola závislostí: `pnpm audit` hlásí 3 střední zranitelnosti v `css-what` přes `cheerio` v nástroji importu (běží jen ručně na počítači člověka, ne v kontejneru serveru jako služba). CI selže až od vysoké.

## Skutečné a naoko

Skutečné: přenositelnost (stejný obraz a záloha jinde, pokud se potvrdí první běh), zálohy a obnova (vyzkoušeno bez kontejneru), uzavřený přístup (vyzkoušeno zvenku na místním serveru), limity. Naoko: nezávislost na provozovateli v plném smyslu návrhu (jeden stroj, jedna kopie), počítadla limitů jsou v paměti jednoho procesu.

## Rozpory a rozhodnutí

- **Skořápka klienta je veřejná.** Zadání 15 chce „bez kódu nic kromě vstupní stránky“; zachoval jsem rozhodnutí balíku 01 (HTML, skripty a ikony veřejné, kvůli vstupní stránce a práci offline). Skripty jsou veřejné i s názvy cest rozhraní; kontrola uzavřenosti hlídá, že v nich nejsou tajné hodnoty.
- **Limit na adresu je vysoký** (6000 za minutu), protože celá místnost sedí za jednou adresou. Špatné kódy se hlídají přísně (10 za 10 minut na adresu). Za bránou je potřeba správně nastavit `TRUST_PROXY_HOPS`, jinak se limity vztahují k bráně.
- **Omezení pokusů o kód** (poznámka balíku 01) je hotové, rentgen vstupní stránky to stále uvádí jako naoko. Text rentgenu jsem nezměnil (patří balíku 01); opravit ho má kdokoli při příští úpravě vstupní stránky.
- **Obraz obsahuje celý pracovní prostor** včetně vývojových závislostí, aby v něm šly `pnpm seed`, `reset`, `backup` a `restore`. Je proto velký (stovky MB). Odlehčení (svazky přes esbuild) je možné později.
- **HTTP/2** (poznámka balíku 02): server sám zůstává na HTTP/1.1, HTTP/2 dělá brána (Caddy, Fly, Railway). Bez brány běží demo jako dřív, jen s limitem spojení v prohlížeči.
- **Server MCP** je za přístupovým kódem (Bearer jen na `/api/mcp`), ověřeno kontrolou uzavřenosti.
- `docs/` jsem neměnil kromě přidání docs/provoz.md a čtyř řádků slovníčku.

## Pro další balíky

- Balík 14: stav pro přednášejícího je `GET /api/ops/status` (JSON); stačí z něj udělat obrazovku. Útrata za AI je v poli `ai`, chyby v `lastErrors`.
- Nový serverový kód, který volá cizí rozhraní nebo přijímá velká těla, musí počítat s tím, že `/api/*` mimo `/api/files` má strop těla 1 MB (`apps/server/src/security.ts`).

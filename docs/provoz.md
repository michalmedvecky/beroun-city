# Provoz dema

Stav: postup je připravený, na cizím stroji zatím nevyzkoušený (viz oddíl [Co zbývá člověku](#co-zbývá-člověku)).

Demo je jeden kontejner. Databáze a soubory leží na svazku `/data`, nastavení je jen v proměnných prostředí. Provozovatel je vyměnitelný: stejný repozitář a stejný archiv zálohy postaví demo na jakémkoli stroji s Dockerem.

## Rychlý start (notebook nebo server)

Potřebuješ Docker s `docker compose`. Do patnácti minut (většinu času zabere první sestavení obrazu):

```sh
git clone https://github.com/michalmedvecky/beroun-city.git && cd beroun-city
cp .env.example .env          # nastav DEMO_ACCESS_CODE, případně OPENAI_API_KEY a další
docker compose up --build -d
```

Na prázdném svazku se demo samo naplní smyšleným světem (`AUTO_SEED=false` to vypne). Otevři `http://localhost:8787/app?kod=<tvůj kód>`. Bez `DEMO_ACCESS_CODE` kontejner nenastartuje.

Bez Composu: `docker build -t beroun-demo .` a `docker run -d -p 8787:8787 -v demo-data:/data -e DEMO_ACCESS_CODE=... beroun-demo`.

Svazek při vázání složky z hostitele (`-v /srv/demo:/data`) musí patřit uživateli s číslem 1000 (`chown 1000:1000 /srv/demo`), v kontejneru běží uživatel `node`.

## Nastavení

Všechno je v proměnných prostředí a každá je popsaná v [.env.example](../.env.example). Důležité pro provoz:

| Proměnná | K čemu |
|---|---|
| `DEMO_ACCESS_CODE` | přístupový kód; změna všechny odhlásí |
| `PRESENTER_CODE` | kód přednášejícího pro `/api/ops/status` |
| `OPENAI_API_KEY`, `ASSISTANT_DAILY_BUDGET_USD` | Medvěd a moderátor, denní strop útraty |
| `GOLEMIO_API_KEY`, `HLIDAC_API_KEY` | otevřená data (nepovinné) |
| `S3_*` | fotky a videa v úložišti S3 místo disku |
| `INSTANCE_KEY_*`, `AGENT_KEY_*` | klíče serveru; bez nich se vygenerují do `/data/keys.json` |
| `VOTING_RESULTS_THRESHOLD`, `PROPOSAL_SIGNATURE_THRESHOLD` | prahy pro hlasování |
| `TRUST_PROXY_HOPS` | kolik bran stojí před serverem |
| `DEMO_DOMAIN` | adresa dema pro Caddy (jediné místo, kde se adresa píše) |

**Tajné hodnoty** (kód, klíč OpenAI, klíče serveru, přístup k S3) nepatří do repozitáře ani do obrazu. Na VPS je dej do souboru `.env` s právy `chmod 600`, na platformách do jejich správy tajných hodnot. Klíče instancí a agentů si pro delší provoz nastav v prostředí (návod na vygenerování je v `.env.example`): jinak žijí jen v `/data/keys.json` a záloha je musí vozit s sebou.

## Hosting: tři možnosti

Cena, postup a co musí udělat zadavatel jsou v [zadani/poznamky/15-nasazeni.md](../zadani/poznamky/15-nasazeni.md). Stručně: všechny tři spouštějí stejný Dockerfile.

- **VPS s Dockerem a Caddy** (například Hetzner): `compose.yaml` s profilem `https`. Nejlevnější a nejvíc přenosné.
- **Fly.io**: `fly.toml` v kořeni, svazek a certifikát řeší platforma.
- **Railway**: staví z Dockerfile, svazek se připojí na `/data`.

### VPS s HTTPS

1. Doména: záznam A (a AAAA) na adresu serveru.
2. Na serveru nainstaluj Docker, naklonuj repozitář, `cp .env.example .env`, nastav `DEMO_ACCESS_CODE`, `DEMO_DOMAIN=demo.example.org` a `TRUST_PROXY_HOPS=1`.
3. `docker compose --profile https up -d --build`. Caddy si sám vyřídí certifikát a mluví HTTP/2 a HTTP/3.
4. Zkontroluj zvenku: `pnpm check:closed --url https://demo.example.org --code <kód>` (nebo `docker compose exec app pnpm check:closed --url https://demo.example.org`).

**Proč HTTP/2.** Živé změny drží jedno dlouhé spojení. Přes HTTP/1.1 dovolí prohlížeč jen asi šest spojení na server, přes HTTP/2 tohle omezení odpadá. Server sám mluví HTTP/1.1, HTTP/2 mu dělá brána (Caddy, Fly, Railway). Stránka sdílí jedno živé spojení, takže by to fungovalo i bez ní, ale s více kartami ve stejném prohlížeči se limit projeví.

### Změna adresy

Adresa je jedno nastavení: `DEMO_DOMAIN` (VPS), `fly certs add` a `fly.toml` (Fly), nastavení domény služby (Railway). V kódu a v klientovi žádná adresa není. Po změně adresy se lidé musí přihlásit znovu kódem (cookie je navázaná na adresu) a vytiskne se nové QR.

## Kubernetes (zvolené nasazení)

Zadavatel vybral vlastní cluster Kubernetes a adresu `https://beroun.city`. Soubory a postup jsou v [deploy/k8s](../deploy/k8s/README.md): jedna kopie, jeden svazek, HTTPS na ingressu, tajné hodnoty v tajemství `demo-secrets` vytvořeném ručně.

## Průběžné nasazování

Soubor `.github/workflows/deploy.yml` se spustí po zelené kontrole na `main`, ale **jen když** je v repozitáři (Settings, Secrets and variables, Actions, záložka Variables) proměnná `DEPLOY_ENABLED=true`. Bez ní se přeskočí a nic se neděje.

| Proměnná (Variables) | Význam |
|---|---|
| `DEPLOY_ENABLED` | `true` zapne nasazování |
| `DEPLOY_TARGET` | `ssh` (VPS) nebo `fly` |
| `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_PATH` | pro `ssh`: stroj, uživatel a složka s `compose.yaml` |
| `FLY_APP` | pro `fly`: jméno aplikace |
| `DEPLOY_URL` | adresa dema; po nasazení se pustí kontrola uzavřenosti |

| Tajná hodnota (Secrets) | Význam |
|---|---|
| `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS` | pro `ssh`: soukromý klíč jen pro nasazení a otisk serveru (`ssh-keyscan host`) |
| `GHCR_PULL_TOKEN` | pro `ssh`: token s právem číst balíčky, aby si server stáhl obraz z GitHub Container Registry |
| `FLY_API_TOKEN` | pro `fly`: `fly tokens create deploy` |

Railway staví po změně `main` samo, tam se nastavuje jen propojení repozitáře. Náhledové prostředí pro pull requesty se nepřipravilo: žádný z hostingů ho nedá bez práce navíc (potřebovalo by další svazek, další přístupový kód a úklid).

Kontrola v GitHub Actions (`.github/workflows/ci.yml`) navíc sestaví obraz, spustí ho, ověří uzavřenost zvenku, krátce zatíží třiceti telefony, zálohuje a obnoví a vypíše všechno do logu. Nepotřebuje žádné tajné hodnoty. Jedna věc k vědomí: **v prostředí, kde se tahle práce psala, nebyl Docker**, takže Dockerfile a tenhle krok se poprvé spustí až v GitHub Actions.

## Převzatý obsah

Převzatý obsah webu města není v gitu ani v obrazu (`.dockerignore` vynechává `data/`, kontrola v CI hledá databáze a `data/` v obrazu i v logu sestavení). Import pouští člověk ručně, mimo sestavení obrazu, kvůli prohlížeči a ohleduplnosti ke zdrojům:

1. Na svém počítači: `pnpm import:data` (viz [tools/import](../tools/import/README.md)). Výsledek je ve složkách `data/import` a `data/open`.
2. Na server přenes tyto dvě složky na svazek: `docker compose stop app && docker run --rm -v beroun-demo_demo-data:/data -v "$PWD/data:/src:ro" alpine sh -c 'cp -r /src/import /src/open /data/ && chown -R 1000:1000 /data'` (název svazku zjistíš přes `docker volume ls`).
3. Zapiš ho do databáze: `docker compose run --rm app pnpm reset` (smaže i smyšlený svět a vytvoří ho znovu, převzatý obsah ze souborů publikuje) a `docker compose up -d`.

Tenhle postup v kontejneru nebyl vyzkoušen (nebyl Docker). Logika `pnpm reset` je vyzkoušená bez kontejneru.

## Zálohy a obnova

- **V serveru:** jednou denně (a při startu, když je poslední starší než den) uloží konzistentní kopii databáze do `$DATA_DIR/backups`, drží sedm posledních. Vypíná se `BACKUP_ENABLED=false`, doba a počet `BACKUP_INTERVAL_HOURS`, `BACKUP_KEEP`. Chrání před poškozením databáze, ne před ztrátou stroje.
- **Celý archiv** (databáze, soubory, klíče, seznamy, převzatý obsah): `./scripts/backup.sh [složka]` na hostiteli, nebo `pnpm backup --out <složka>`. Server při tom běží. Archiv obsahuje `keys.json` a je tedy citlivý jako heslo. **Odnes ho mimo stroj** (`scp`, `rclone`, S3 s verzemi). Doporučený cron: `15 3 * * * cd /srv/beroun-city && ./scripts/backup.sh /srv/zalohy`.
- **S3:** fotky a videa v bucketu archiv neobsahuje. Zapni v bucketu verze nebo kopii do druhého bucketu.
- **Obnova:** `./scripts/restore.sh zalohy/beroun-demo-<čas>.tar.gz` (zastaví server, odloží stará data stranou, rozbalí, zkontroluje databázi, spustí). Bez Composu: zastav server a `pnpm restore <archiv>` s nastaveným `DATA_DIR`.
- **Noční reset smyšleného světa** (volitelně): v `.env` `NIGHTLY_RESET=true` a v cronu `30 3 * * * cd /srv/beroun-city && ./scripts/nightly-reset.sh`. Před resetem skript udělá zálohu. Bez `NIGHTLY_RESET=true` nedělá nic. Reset smaže i to, co lidé v demu vytvořili.

## Stěhování na jiný hosting (do hodiny)

1. Na starém místě: `./scripts/backup.sh` a archiv přenes na nový stroj. (Změnu adresy uděláš až na konci.)
2. Na novém místě: naklonuj repozitář, vyplň `.env` (stejné hodnoty tajných hodnot a klíčů!), `docker compose up --build -d`, počkej na zdravý stav, pak `./scripts/restore.sh archiv.tar.gz`.
3. Přepni DNS na nový stroj (nízká hodnota TTL den předem). Pusť `pnpm check:closed --url https://nova-adresa --code <kód>`.
4. Starý stroj nech běžet do doby, než se DNS všude přepne, pak ho zastav. Změny provedené mezitím se ztratí: v den přepnutí nikdo nic důležitého nevytváří.

Čas stěhování na druhý hosting zatím **nebyl změřen** (chyběl druhý hosting). Do tabulky ho doplní člověk, který stěhování poprvé provede:

| Datum | Odkud, kam | Kdo | Doba | Poznámka |
|---|---|---|---|---|
| | | | | |

## Bezpečnostní základ

- **Hlavičky:** přísná CSP (nic od třetích stran kromě dlaždic mapy a náhledů z Wikimedia Commons), `X-Content-Type-Options`, `Referrer-Policy`, HSTS, `Permissions-Policy` (kamera, poloha a mikrofon jen pro vlastní adresu), `X-Robots-Tag: noindex` a `robots.txt` se zákazem všeho.
- **Omezení počtu požadavků:** po deseti špatných přístupových kódech z jedné adresy za deset minut se adresa na deset minut zablokuje (429). Celé rozhraní má strop 6000 požadavků za minutu z jedné adresy (celá místnost sedí za jednou wifi). Nahrávání souborů má navíc limit na identitu a hodinu. Počítadla jsou v paměti jednoho procesu: po restartu začínají znovu, a platí jen pro jeden běžící server.
- **Nahrávání:** velikost těla požadavku se omezuje už podle hlavičky (fotka 10 MB, video 50 MB, ostatní 1 MB), typy souborů jsou povolené jen obrázkové a video (`ALLOWED_MIME_TYPES`).
- **Za bránou** nastav `TRUST_PROXY_HOPS`. Bez toho by všichni vypadali jako adresa brány. Se špatnou hodnotou by šlo adresu podvrhnout, proto výchozí 0.
- **Tajemství v klientovi:** nejsou. Kontrola uzavřenosti hledá v klientovi klíče a přístupový kód.
- **Závislosti:** `pnpm audit` v GitHub Actions selže při vysoké nebo kritické zranitelnosti, Dependabot týdně navrhuje aktualizace.
- **Co nejde z hlediska bezpečnosti:** vstupní stránka a skripty klienta jsou veřejné (jinak by nešla vstupní stránka ani práce offline). Obsah, soubory a MCP jsou za kódem.

## Uzavřenost: kontrola zvenku

```sh
pnpm check:closed --url https://demo.example.org --code <kód>   # s kódem ověří i to, že se dá vstoupit
pnpm check:closed --url https://demo.example.org --brute        # ještě zablokuje VAŠI adresu na deset minut
```

Bez kódu zkouší všechny adresy rozhraní, které klient zmiňuje, a pevný seznam (záznamy, proud změn, soubory, MCP, stav pro přednášejícího, otevřená data), všemi metodami: musí vrátit 401. Dále zákaz indexování, hlavičky, HSTS a přesměrování na https, nevydávání souborů serveru (`.env`, databáze, `.git`, průchod složkami) a tajné hodnoty ve vstupní stránce. Spusť ji po každém nasazení a před prezentací.

## Zátěž: třicet telefonů

```sh
pnpm load --url http://localhost:8787 --code <kód> --phones 30 --seconds 60
```

Každý telefon má vlastní klíč a identitu, drží živé spojení, zapisuje příspěvky, posílá fotky (asi 400 kB) a čte seznamy. Měří dobu zápisu, nahrání, čtení a čas, za který příspěvek dorazí ostatním telefonům, a hlídá, aby nic nechybělo. Selže při chybě, při zápisu p95 nad 500 ms a při nedoručených změnách. Skript nechává záznamy v databázi: pouštěj ho jen proti zkušební. Jiné adresy než `localhost` chtějí `--force`.

Naměřené hodnoty jsou v [poznámkách k balíku 15](../zadani/poznamky/15-nasazeni.md#zátěž). Byly měřené na jednom stroji bez sítě a bez HTTPS, na skutečné wifi a za hostingem budou horší: změř znovu na ostrém místě.

## Sledování

- `/api/health` je otevřené (hosting ho smí sledovat) a nic neprozradí.
- `GET /api/ops/status` (přístupový kód v cookie, případně hlavička `X-Presenter-Code`) vrací: verzi, dobu běhu, počet záznamů, velikost databáze, útratu za AI dnes (volání a USD), počty požadavků, odmítnutých pro limit a chyb serveru a posledních deset chyb (čas, cesta, stav, bez těl a adres). Obrazovka pro přednášejícího nad tímhle rozhraním patří balíku 14.
- Kontejner má `HEALTHCHECK`. Logy: `docker compose logs -f app`.
- Žádná služba třetí strany nic nesleduje.

## Zkouška na telefonech

Seznam pro iPhone (Safari) a Android (Chrome). Zatím **nevyzkoušeno na žádném skutečném telefonu**, všechna pole jsou prázdná. Kdo krok prošel, napíše do tabulky jméno nebo přezdívku, datum, verzi systému a výsledek (ano, ne, poznámka). Dělej to na adrese s HTTPS (kamera, poloha, upozornění a práce offline ho vyžadují) a s `?kod=` z QR.

| # | Krok | iPhone (Safari) | Android (Chrome) |
|---|---|---|---|
| 1 | Naskenuj QR z plátna foťákem telefonu, otevře se prohlížeč a do deseti vteřin jsi uvnitř | | |
| 2 | Kód z adresy zmizí, po zavření a otevření karty jsi pořád uvnitř | | |
| 3 | Vytvoř identitu (bez registrace). Podpis záznamů funguje (u iPhonu hlavně: Safari umí Ed25519 ve WebCrypto, jinak klient ukáže hlášku) | | |
| 4 | Napiš příspěvek a ověř, že se ukáže ostatním do vteřiny | | |
| 5 | Přidej na plochu (iPhone: Sdílet, Přidat na plochu; Android: nabídka, Nainstalovat aplikaci). Ikona a název sedí, aplikace se otevře bez adresního řádku | | |
| 6 | Upozornění: povol je (na iPhonu jen z aplikace přidané na plochu), pošli si zkušební upozornění, klepnutí otevře správnou obrazovku. Potřebuje `VAPID_*` klíče na serveru | | |
| 7 | Foťák: vyfoť fotku do příspěvku nebo do hlášení závady, zmenší se a nahraje | | |
| 8 | Sken kódu: naskenuj QR kámoše nebo odznaku v aplikaci | | |
| 9 | Poloha: povol polohu, hlášení závady nebo moje ulice ji použije; po zamítnutí aplikace nespadne a nabídne ruční volbu | | |
| 10 | Mapa závad se vykreslí a jde s ní hýbat | | |
| 11 | Ztráta signálu: po první návštěvě zapni letový režim a aplikaci otevři. Skořápka se načte, ukáže se, že jsi offline. Vytvoř záznam, vypni letový režim: odešle se | | |
| 12 | Na šířce 360 px nikde nepřetéká obsah, pole neztrácí zoom na 16 px | | |
| 13 | Dva vzhledy (klasický, obrázkový), tmavý režim a snížený pohyb v nastavení systému | | |
| 14 | VoiceOver (iPhone) nebo TalkBack (Android) přečte hlavní obrazovky a tlačítka | | |
| 15 | Wifi zasedačky: totéž přes mobilní data a přes hotspot přednášejícího | | |

## Co zbývá člověku

- Vybrat hosting, doménu a zadat přístupy (viz poznámky), pak nasazení je jeden krok.
- Poprvé spustit `docker compose up` a ověřit patnáct minut od čisté instalace (v prostředí tvorby nebyl Docker).
- Přestěhovat demo na druhý hosting a zapsat dobu.
- Projít seznam na skutečných telefonech.
- Změřit zátěž na skutečném hostingu a z mobilní sítě.
- Vyzkoušet S3 proti skutečnému poskytovateli (zatím jen proti falešnému serveru v testech balíku 02).
- Po nasazení pustit `pnpm check:closed` na ostrou adresu.

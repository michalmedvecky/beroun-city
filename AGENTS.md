# Společná pravidla pro agenty

Tento soubor platí pro každého, kdo v repozitáři pracuje, člověka i agenta. Jednotlivé balíky práce jsou v [zadani/](zadani/). Než začneš, přečti tento soubor, své zadání a dokumenty, na které zadání odkazuje.

## Co stavíme

Uzavřené **demo** otevřené městské platformy pro prezentaci radě města Beroun. Demo má ukázat všechny služby z [docs/06-sluzby.md](docs/06-sluzby.md). Není to ostrý systém: část věcí je naoko a demo to o sobě poctivě říká. Co má demo umět a jaká má pravidla, je v [docs/08-demo.md](docs/08-demo.md).

Rozhodnutí v `docs/` jsou výsledek dlouhé diskuse. **Neměň je.** Když ti připadá, že je některé špatně nebo si dvě odporují, zapiš to do `zadani/poznamky/` (viz níže) a drž se textu.

## Technický základ

Jeden repozitář, všude TypeScript.

| Část | Volba |
|---|---|
| Správce balíčků | pnpm, pracovní prostory |
| Klient | React, Vite, React Router, PWA |
| Styly | CSS proměnné a moduly, žádná těžká knihovna komponent |
| Server | Node, Hono |
| Databáze | SQLite |
| Soubory (fotky, video) | S3 kompatibilní úložiště, při vývoji složka na disku |
| Živé změny | Server-Sent Events |
| Mapy | MapLibre GL, podklad z OpenStreetMap |
| AI | OpenAI API, jen ze serveru |
| Testy | Vitest, Playwright |
| Nasazení | jeden kontejner (Docker) |

Použij aktuální stabilní verze. Čísla verzí a rozhraní knihoven si ověř v jejich dokumentaci, nepiš je z paměti.

### Rozvržení

```
apps/web        klient: všechny plochy v jedné aplikaci
apps/server     server: příjem a čtení záznamů, soubory, živé změny, AI
packages/records  schémata záznamů, typy, podpis a ověření
packages/ui     vzhled, sdílené komponenty, rentgen
tools/import    převzetí obsahu a otevřených dat
tools/seed      smyšlení obyvatelé, výchozí stav, reset
data/           převzatý obsah a databáze, NENÍ v gitu
docs/           návrh
zadani/         balíky práce
prototypy/      klikací prototyp jako vizuální předloha
```

### Plochy klienta

| Cesta | Plocha |
|---|---|
| `/` | web města |
| `/app` | aplikace |
| `/pruvodce` | průvodce okresem |
| `/displej` | displej na plátno a do výkladu |

### Příkazy

Spouštěj z kořene repozitáře. Potřebuješ Node 22.12 nebo novější a pnpm (verze je v `package.json`).

| Příkaz | Co dělá |
|---|---|
| `pnpm install` | nainstaluje závislosti všech pracovních prostorů |
| `pnpm dev` | spustí klienta (Vite, http://localhost:5173) i server (Hono, port 8787) jedním příkazem; klient posílá `/api` na server |
| `pnpm build` | sestaví klienta do `apps/web/dist` a server do `apps/server/dist` |
| `pnpm start` | spustí sestavený server, který obsluhuje i sestaveného klienta (http://localhost:8787) |
| `pnpm test` | jednotkové testy (Vitest) ve všech balících |
| `pnpm test:e2e` | sestaví vše a pustí Playwright na šířce 360 px proti sestavenému serveru |
| `pnpm lint` | ESLint a kontrola formátu (Prettier) |
| `pnpm format` | přeformátuje kód Prettierem |
| `pnpm typecheck` | kontrola typů (TypeScript) ve všech balících |
| `pnpm seed` | naplní prázdnou databázi smyšleným světem, zástupkami a převzatým obsahem z `data/` ([tools/seed](tools/seed/README.md)) |
| `pnpm reset` | vrátí databázi a soubory do výchozího stavu, převzatý obsah v `data/` nechá být |
| `pnpm import:data` | jednorázově převezme obsah webu města a otevřená data do `data/` ([tools/import](tools/import/README.md)); spouští člověk ručně |
| `pnpm check:data` | selže, když se převzatý obsah dostal do gitu |

Nastavení jen v proměnných prostředí, popis v [.env.example](.env.example). Bez `DEMO_ACCESS_CODE` server nenastartuje. Playwright používá vlastní testovací kód, ne ten skutečný. Když se verze prohlížeče Playwrightu neshoduje s nainstalovaným Chromiem, nastav `PLAYWRIGHT_CHROMIUM_EXECUTABLE` na cestu k němu.

Jak přidat funkci do navigace a napsat k ní rentgen, je v [README](README.md#jak-to-spustit).

## Záznamy jsou smlouva

Všechno, co uživatel vytvoří, je **záznam** podle schématu v `packages/records`. Záznam se podepisuje v prohlížeči klíčem zařízení a server podpis ověřuje. Tohle je v demu skutečné.

- Nový druh dat znamená nové schéma v `packages/records`, ne tabulku bokem.
- Schémata mění jen balík 02. Když ti v nich něco chybí, napiš to do poznámek a domluv to v pull requestu.
- Každý záznam nese instanci, autora, čas, expiraci a třídu viditelnosti.

## Rentgen

Každá obrazovka, která něco vytváří nebo ukazuje, má tlačítko rentgenu. Ten říká:

1. jaký záznam vznikl nebo se čte,
2. kdo ho podepsal,
3. kde by v ostrém provozu ležel a kdo ho uvidí,
4. **co je v demu skutečné a co naoko.**

Bod 4 je povinný. Funkce bez popisu v rentgenu není hotová. Nikdy netvrď, že něco je šifrované, tajné nebo ověřené, když to v demu není.

## Jazyk

- Texty pro lidi, dokumentace, zadání a komentáře v pull requestech: česky.
- Názvy v kódu, názvy souborů se zdrojovým kódem a popisy commitů: anglicky.
- Pro každý pojem použij anglický protějšek ze [slovníčku](docs/slovnicek.md). Nový pojem do slovníčku přidej.
- V textech aplikace tykáme, píšeme krátce a lidsky. Žádná úředničina.

## Data a soukromí

- **Převzatý obsah webu města do gitu nepatří.** Leží v `data/`. V gitu je jen nástroj, který ho načte.
- **Žádná skutečná jména lidí.** Smyšlení obyvatelé jsou smyšlení. Z úřední desky jen název dokumentu a odkaz.
- **Tajné klíče jen v proměnných prostředí.** Nikdy v kódu, v commitu ani v klientovi. `.env` není v gitu, `.env.example` ano.
- **Všude „neoficiální demo“.** Na každé ploše viditelně.
- U převzatého obsahu a otevřených dat vždy zdroj a odkaz. U dat z Hlídače státu u každého údaje.
- Fotografie jen s volnou licencí a s uvedením autora a licence.

## Kvalita

- **Nejdřív mobil.** Všechno musí fungovat na šířce 360 px, v Safari na iPhonu a v Chromu na Androidu.
- Přístupnost: ovládání z klávesnice, popisky pro čtečky, kontrast, respektovat omezení pohybu.
- Dva vzhledy, klasický a obrázkový, řeší `packages/ui` přes proměnné. Nepiš barvy natvrdo.
- Ke každé funkci test hlavní cesty v Playwrightu na mobilním rozlišení.
- Žádné služby třetích stran v klientovi, které by sledovaly uživatele.

## Jak pracovat

1. Jeden balík, jedna větev `balik/NN-nazev`, jeden pull request do `main`.
2. Drž se rozsahu svého zadání. Co je „mimo rozsah“, nedělej, ani když to vypadá snadno.
3. Co potřebuješ od jiného balíku a ještě neexistuje, nahraď jednoduchou zástupkou za rozhraním a zapiš to do poznámek.
4. Před odevzdáním musí projít `pnpm lint`, `pnpm typecheck`, `pnpm test` a `pnpm build`.
5. V pull requestu napiš: co je hotové, co je naoko, co jsi neudělal a proč, jak to vyzkoušet.
6. Nehlas jako hotové něco, co jsi nevyzkoušel.

### Poznámky

Otázky, rozpory a věci k rozhodnutí piš do `zadani/poznamky/NN-nazev.md`. O věcech, které patří zadavateli (co má platforma dělat, co je veřejné, jak se co jmenuje), nerozhoduj sám. Zvol nejbližší výklad textu, pokračuj a otázku zapiš.

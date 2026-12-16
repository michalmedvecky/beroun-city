# beroun.city

Otevřený návrh městské infrastruktury nového typu. Jedna „věc“ místo úředního webu a deseti samostatných aplikací: pro soudržnost obyvatel, jednodušší každodenní život, turismus a lidštější komunikaci s úřadem. Pracovní název aplikace je **Brána**, asistent se jmenuje **Medvěd**.

Návrh vzniká pro Beroun, ale je psaný tak, aby si ho mohlo spustit jakékoli město jako vlastní instanci.

> **Stav: návrh v diskusi.** Není to oficiální projekt města Beroun. Tento repozitář obsahuje sepsaný návrh, podklady a vznikající kód uzavřeného dema. Právní stránka je zatím záměrně stranou, zajímá nás, co je technicky a lidsky možné.

## Proč

- Úřední web a hromada externích aplikací lidem život nezjednodušují.
- Místní komunita dnes žije ve facebookových skupinách, kde město nemá hlas a lidé nemají ověřenou identitu.
- Mladí se na město dívají jinak než úřad. Chceme se na něj podívat jejich očima.

## Šest pilířů

1. **Backend pod městem, nezávislý na hostingu.** Město drží kryptografický klíč, kterým provozovateli propůjčuje právo službu řídit na dobu určitou, a může mu ho kdykoli odebrat.
2. **Úložiště kdekoli.** S3, obyčejné HTTP, Storj. Výpočet se pronajímá jen na potřebnou dobu. Výpadek znamená zpoždění, ne ztrátu.
3. **Datové zdroje napojené agenty.** Městská data, stát, sociální sítě, občané.
4. **Mnoho rozhraní nad stejnými daty.** Web, mobil, hlas, displeje ve výkladech, napojení cizích AI asistentů.
5. **Nic není soukromé kromě zpráv.** Zprávy jsou šifrované mezi koncovými zařízeními.
6. **Všechno otevřené.** Kód, pravidla moderace, recepty feedů i zadání pro agenty jsou v tomto repozitáři. Tajné jsou jen klíče.

## Co tu najdete

| Dokument | O čem je |
|---|---|
| [Vize](docs/00-vize.md) | komu a k čemu to má sloužit, jak má být „zdravě návyková“ |
| [Principy](docs/01-principy.md) | pilíře a pravidla, která z nich plynou |
| [Identita](docs/02-identita.md) | anonymní identita, stupně ověření, děti, instituce, ztráta mobilu |
| [Záznamy a jádro](docs/03-zaznamy-a-jadro.md) | cesta jednoho záznamu, expirace, úložiště, výpočet |
| [Důvěra a správa](docs/04-duvera-a-sprava.md) | klíč města, pověření provozovatele, svědci |
| [Soukromí](docs/05-soukromi.md) | co je veřejné, co šifrované a co neveřejné |
| [Služby](docs/06-sluzby.md) | katalog všeho, co má platforma umět |
| [Scénáře](docs/07-scenare.md) | šest scénářů krok za krokem |
| [Demo](docs/08-demo.md) | uzavřené demo pro radu města |
| [Technologie](docs/09-technologie.md) | zvolené otevřené standardy a kde návrhu nestačí |
| [Otevřené otázky](docs/10-otevrene-otazky.md) | co ještě není rozhodnuto |
| [Federace](docs/11-federace.md) | jak spolupracují města mezi sebou, bez centra |
| [Slovníček](docs/slovnicek.md) | české pojmy a jejich anglické protějšky pro kód |
| [Průzkumy](docs/pruzkum/) | rešerše technologií a veřejných dat o Berounsku |
| [Mapa](docs/mapa/index.html) | celý návrh na jedné stránce (HTML, otevřete v prohlížeči) |
| [Zadání](zadani/) | rozdělení dema na 15 balíků práce pro agenty, společná pravidla jsou v [AGENTS.md](AGENTS.md) |
| [Prototyp](prototypy/) | klikací prototyp aplikace jako vizuální předloha |

## Jak to spustit

Demo je v začátcích: běží kostra se čtyřmi plochami, přístupem na kód, dvěma vzhledy a rentgenem. Služby přibývají po balících, viz [zadání](zadani/).

Potřebuješ Node 22.12 nebo novější a pnpm.

```sh
pnpm install
cp .env.example .env      # a nastav vlastní DEMO_ACCESS_CODE
pnpm dev                  # klient na http://localhost:5173, server na portu 8787
```

Otevři `http://localhost:5173/app?kod=<tvůj kód>`. Kód z odkazu tě pustí dovnitř bez psaní a z adresy zmizí. Bez kódu uvidíš jen vstupní stránku.

| Cesta | Plocha |
|---|---|
| `/` | web města |
| `/app` | aplikace |
| `/pruvodce` | průvodce okresem |
| `/displej` | displej na plátno a do výkladu |

Sestavení a spuštění jako v provozu: `pnpm build` a `pnpm start` (server obsluhuje i klienta na portu z `PORT`). Kontroly: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`. Všechny příkazy jsou v [AGENTS.md](AGENTS.md#příkazy). Spuštění v kontejneru, nasazení, zálohy a stěhování: [docs/provoz.md](docs/provoz.md).

### Jak přidat funkci

1. Kód funkce patří do `apps/web/src/features/<nazev>/`, serverová část do `apps/server/src/features/<nazev>/`.
2. Vedle kódu popis rentgenu přes `defineXRay` z `@beroun/ui`: co vzniká nebo se čte, kdo podepisuje, kde by to leželo, kdo to uvidí, co je skutečné a co naoko. Neúplný popis aplikace odmítne.
3. Jeden záznam v [apps/web/src/features/registry.ts](apps/web/src/features/registry.ts): název, ikona, cesta, komu je dostupná, obrazovka a popis rentgenu. Funkce se tím objeví na rozcestí aplikace, a když má `nav: true`, i ve spodní liště.
4. Záznamy vytváříš a čteš přes `useRecords()` a `useLiveRecords()` z `apps/web/src/records/useRecords.ts`. Vytvořený záznam dostane rentgen sám, přečtený mu předáš přes `useXRayReport()`.
5. Serverová část je jeden záznam v [apps/server/src/features/registry.ts](apps/server/src/features/registry.ts) a dostane službu záznamů. Jak záznamy vypadají a jak je server přijímá, je v [packages/records/README.md](packages/records/README.md), všechny typy v [packages/records/TYPES.md](packages/records/TYPES.md).

Všechny popisy rentgenu vrátí `listXRayDescriptions()` z `@beroun/ui`.

## Jak číst stav

V dokumentech rozlišujeme tři stavy:

- **Domluveno:** prošlo diskusí a platí.
- **Návrh:** doporučení, které ještě nikdo nepotvrdil nebo které čeká na prototyp.
- **Otevřené:** víme, že to musíme rozhodnout, a ještě jsme to neudělali.

Průzkumy mají vlastní značky u každého tvrzení (ověřeno ze zdroje, nebo ne). Co ověřené není, je tak označené.

## Jazyk

Dokumentace je česky. Názvy v kódu a popisy změn budou anglicky, aby se řešení dalo snadno použít i jinde. Převod pojmů drží [slovníček](docs/slovnicek.md).

## Licence

Kód: [GNU AGPL verze 3 nebo novější](LICENSE). Dokumentace a texty v tomto repozitáři: Creative Commons BY-SA 4.0.

Záměr je, aby každý, kdo řešení použije, od začátku jednal otevřeně. Licence sama vynutí jen zveřejnění upraveného kódu. Otevřené jednání má vynutit technika: povinné veřejné seznamy záznamů a nezávislí svědci, viz [Důvěra a správa](docs/04-duvera-a-sprava.md).

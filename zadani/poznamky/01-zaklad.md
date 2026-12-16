# Poznámky k balíku 01 Základ

## Otázky na zadavatele

**Co je bez kódu vidět.** Zadání říká „bez platného kódu se nezobrazí nic kromě vstupní stránky“. Server bez kódu vydá jen skořápku klienta (HTML, skripty, styly, ikony), `robots.txt` a zdravotní kontrolu `/api/health`. Všechno ostatní pod `/api` vrací 401. Ve skořápce není žádný obsah, klient bez kódu ukáže jen vstupní stránku. Skořápku jsem nechal veřejnou, protože jinak nejde vstupní stránka ani práce offline. Pokud má být za kódem i samotný kód klienta, je to změna pro balík 15.

**Kód v odkazu.** Zvolil jsem parametr `?kod=...` (například `/app?kod=...`). Klient ho pošle na server, dostane cookie jen pro server (http-only, platí 30 dní) a kód z adresy smaže. Cookie je odvozená z kódu, takže změna `DEMO_ACCESS_CODE` všechny odhlásí. Délku platnosti a název parametru může zadavatel změnit.

**Text lišty.** Na každé ploše je lišta „Neoficiální demo · není to web ani aplikace města Beroun“. Přesné znění je na zadavateli.

**Ukázková funkce.** Funkce „Ukázka“ (`/app/ukazka`) splňuje bod „ukázková funkce přidaná jedním záznamem v registru“ a slouží jako vzor pro další balíky. Je v navigaci. Jestli ji před prezentací odebrat, rozhodne zadavatel nebo balík 14.

**Ikona a logo.** Ikona aplikace (oblouk brány) je moje provizorní kresba v `apps/web/public/icons/`. Klidně ji nahraďte.

## Rozpory

**Displej bez ovládání a rentgen.** Zadání 14 chce displej „bez ovládání“, AGENTS.md chce rentgen na každé obrazovce, která něco ukazuje. Na displeji je proto jen malé tlačítko rentgenu v rohu. Balík 14 ho může schovat.

**Barvy z prototypu a kontrast.** Červená z prototypu (`#d9482b`) má s bílým písmem kontrast 4,3:1, pod požadovaných 4,5:1. V klasickém vzhledu je akcent proto o odstín tmavší (`#c43d22`), v obrázkovém je přechod na tlačítkách tmavší než v prototypu. Ostatní barvy odpovídají prototypu.

**„Jedním záznamem v jednom souboru.“** Nová funkce je jeden záznam v `apps/web/src/features/registry.ts`. K tomu patří ještě řádek s importem jejího popisu rentgenu, protože popisy musí být k dispozici i bez načtení obrazovky (přehled rentgenu v balíku 14).

## Zástupky místo práce jiných balíků

- **Role (balík 03).** Přepínač rolí má místo v hlavičce aplikace a stav v klientovi. Postavy jsou zatím jen popisky v `apps/web/src/demo/roles.ts` (podle docs/08-demo.md a zadání 03). Stupeň identity je vždy „anonymní“ (`tier` v `apps/web/src/demo/DemoState.tsx`). Balík 03 obojí nahradí skutečnými identitami.
- **Instance (balík 02).** Přepínač Beroun a Králův Dvůr mění jen stav v klientovi a popisek. Identifikátory jsou `beroun` a `kralovy-dvur` v `apps/web/src/demo/instances.ts`.
- **Záznamy (balík 02).** `packages/records` je prázdný. Rentgen přijímá jakákoli data (`record: unknown`) s typem a podpisem slovy. Ukázková funkce vytváří objekt `demo.example`, který není záznam podle schématu, není podepsaný a nikam se neposílá. Rentgen to tak říká. Klientská knihovna balíku 02 má po vytvoření záznamu volat `useXRayReport()` z `@beroun/ui`.
- **Seed a reset (balík 04).** `pnpm seed` a `pnpm reset` existují, ale jen vypíšou, že zatím není co dělat. `tools/import` je stejná zástupka.
- **Omezení pokusů o kód (balík 15).** Server zatím nepočítá neúspěšné pokusy o přístupový kód. Rentgen vstupní stránky to uvádí jako naoko.

## Pro další balíky

- **Přehled rentgenu (balík 14).** Popisy se registrují přes `defineXRay` při importu. Pro úplný seznam stačí importovat `apps/web/src/features/registry.ts` a `apps/web/src/xray/surfaces.ts` a zavolat `listXRayDescriptions()`. Neúplný popis (chybí pole nebo skutečné a naoko) vyhodí chybu už při načtení.
- **Bezpečnostní hlavičky.** Server posílá přísnou CSP: skripty, styly, obrázky i spojení jen z vlastní adresy. Mapy (podklady OpenStreetMap) budou potřebovat rozšířit `img-src` a `connect-src` v `apps/server/src/app.ts`.
- **Verze TypeScriptu.** Nejnovější stabilní TypeScript je 7.0.2, ale typescript-eslint 8.76 podporuje jen verze pod 6.1. Repozitář proto používá TypeScript 6.0.3. Až typescript-eslint podporu přidá, stačí zvednout verzi.
- **Node.** Kontrola v GitHub Actions a `.nvmrc` používají Node 22, na kterém jsem vše zkoušel.

## Co jsem neudělal a proč

- **Zkouška na skutečném iPhonu a Androidu** (přidání na plochu, spuštění bez připojení). Neměl jsem k dispozici telefony. Práci offline jsem ověřil jen v Chromiu v Playwrightu: po první návštěvě se skořápka otevře i bez sítě. Na telefonech to musí vyzkoušet člověk.
- **Běh kontroly v GitHub Actions.** Ke GitHubu jsem neměl přístup přes API, takže jsem workflow nespustil. Lokálně prochází každý jeho krok. Verze akcí jsem vzal z nejnovějších značek v jejich repozitářích.

# 01 Základ

## Cíl

Postavit kostru, do které ostatní balíky jen přidávají funkce. Po tomto balíku jde demo spustit, přihlásit se kódem, přepínat plochy, vzhledy a instance, i když jsou obrazovky prázdné.

## Přečti si

- [AGENTS.md](../AGENTS.md)
- [docs/00-vize.md](../docs/00-vize.md), [docs/08-demo.md](../docs/08-demo.md)
- klikací prototyp v [prototypy/](../prototypy/) jako vizuální předlohu obou vzhledů

## Rozsah

1. **Repozitář.** Pracovní prostory podle rozvržení v AGENTS.md, společné nastavení TypeScriptu, lint, formátování, Vitest, Playwright s mobilním rozlišením. Příkazy z AGENTS.md. Kontrola v GitHub Actions: lint, typy, testy, sestavení.
2. **Klient.** Jedna aplikace se čtyřmi plochami na cestách `/`, `/app`, `/pruvodce`, `/displej`. PWA: manifest, ikony, práce offline pro skořápku aplikace.
3. **Vzhled v `packages/ui`.** Proměnné pro barvy, písmo, rozestupy. Dva vzhledy, klasický a obrázkový, přepínané jedním atributem. Základní komponenty: tlačítko, karta, štítek, pole, přepínač, spodní list, oznámení, spodní navigace, hlavička.
4. **Navigace aplikace.** Spodní lišta a registr funkcí: nová funkce se přidá jedním záznamem v jednom souboru (název, ikona, cesta, komu je dostupná).
5. **Přístup na kód.** Bez platného kódu v odkazu nebo zadaného ručně se nezobrazí nic kromě vstupní stránky. Kód je v proměnné prostředí. Hlavičky a `robots.txt` zakazují indexování.
6. **Lišta „neoficiální demo“** na každé ploše.
7. **Rentgen.** Komponenta a rozhraní: funkce zaregistruje popis (co je skutečné, co naoko, kde by data ležela, kdo je uvidí) a při akci předá poslední záznam. Rentgen ho ukáže čitelně i jako surová data. Zapisuj popisy tak, aby je balík 14 uměl vypsat pohromadě.
8. **Přepínač instance.** Beroun a Králův Dvůr. Zatím jen stav v klientovi a místo v hlavičce.
9. **Přepínač rolí.** Místo v rozhraní a stav. Samotné role dodá balík 03.
10. **Server.** Prázdná aplikace se zdravotní kontrolou, obsluhou sestaveného klienta a ověřením přístupového kódu.
11. **Dokumentace pro vývoj.** `README` v kořeni doplň o oddíl „Jak to spustit“. Do AGENTS.md zapiš skutečné příkazy.

## Mimo rozsah

- Schémata záznamů a databáze (balík 02).
- Jakákoli služba z katalogu.
- Nasazení (balík 15).

## Skutečné a naoko

Všechno v tomto balíku je skutečné.

## Hotovo, když

- `pnpm dev` spustí klienta i server jedním příkazem.
- Bez kódu se nedostanu dál než na vstupní stránku. S kódem v odkazu jsem uvnitř bez psaní.
- Všechny čtyři plochy existují a jdou mezi sebou přepínat.
- Oba vzhledy fungují na všech základních komponentách.
- Ukázková funkce přidaná jedním záznamem v registru se objeví v navigaci a má funkční rentgen.
- Kontrola v GitHub Actions prochází.

## Jak ověřit

- Playwright na šířce 360 px: vstup s kódem a bez něj, přepnutí ploch, vzhledu a instance, otevření rentgenu.
- Ručně na iPhonu a Androidu: přidání na plochu, spuštění bez připojení ukáže skořápku.

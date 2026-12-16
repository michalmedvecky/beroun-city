# 15 Nasazení

## Cíl

Demo běží na jedné adrese, spolehlivě, levně a tak, aby ho šlo během hodiny přestěhovat jinam. I tohle je součást vize: provozovatel je vyměnitelný.

## Přečti si

- [docs/08-demo.md](../docs/08-demo.md) oddíly Pravidla uzavřeného dema a Pojistky pro prezentaci
- [docs/01-principy.md](../docs/01-principy.md)
- [AGENTS.md](../AGENTS.md) oddíl Data a soukromí

## Rozsah

1. **Kontejner.** Jeden obraz se serverem a sestaveným klientem. Databáze a soubory na připojeném svazku nebo v úložišti kompatibilním s S3. Spuštění jedním příkazem i na notebooku.
2. **Nastavení jen proměnnými prostředí,** popsané v `.env.example`: přístupový kód, kód přednášejícího, klíč OpenAI, klíče k otevřeným datům, strop útraty, adresa úložiště, prahy pro hlasování.
3. **Hosting.** Navrhni dvě až tři možnosti s cenou a postupem a nech rozhodnout zadavatele (zapiš do poznámek). Podmínky: evropské datové centrum, HTTPS, běh bez uspávání v den prezentace, žádná závislost, která by bránila přestěhování. Nasazuj, až zadavatel vybere a dodá přístupy.
4. **Návod na přestěhování** `docs/provoz.md`: jak demo postavit jinde z repozitáře, zálohy a tajných hodnot. Vyzkoušej ho na druhém místě.
5. **Průběžné nasazování** z `main` po zelených kontrolách. Náhledové prostředí pro pull requesty, pokud to hosting dá bez práce navíc.
6. **Převzatý obsah.** Import se pouští ručně mimo sestavení obrazu a jeho výsledek žije jen na svazku. Ověř, že není v obrazu, v gitu ani v logu sestavení.
7. **Uzavřenost.** Ověř zvenku: bez kódu nic kromě vstupní stránky, zákaz indexování, žádné veřejné rozhraní bez kódu včetně souborů a serveru MCP.
8. **Zálohy.** Denní kopie databáze a souborů, obnova vyzkoušená. Noční reset smyšleného světa volitelně vypínačem.
9. **Bezpečnostní základ.** Hlavičky, omezení počtu požadavků, velikosti nahrávaných souborů a jejich typů, žádná tajemství v klientovi. Kontrola závislostí v GitHub Actions.
10. **Zátěž.** Skript, který napodobí 30 telefonů v místnosti: připojení k živým změnám, zápisy, fotky. Změř a zapiš výsledek.
11. **Sledování.** Zdravotní kontrola, přehled chyb a útraty za AI pro přednášejícího. Bez služeb, které by sledovaly uživatele.
12. **Zkouška na zařízeních.** Seznam kroků pro iPhone se Safari a Android s Chromem: vstup přes QR, přidání na plochu, upozornění, foťák a sken kódu, poloha, práce po ztrátě signálu. Projdi ho na skutečných telefonech, nebo jasně napiš, co zůstalo nevyzkoušené a musí projít člověk.
13. **Doména.** Připrav nasazení tak, aby šla adresa změnit jedním nastavením. Název a doménu vybírá zadavatel.

## Mimo rozsah

- Provoz pro veřejnost a škálování nad jednu místnost.
- Zrcadlení do více úložišť, pronajímaný výpočet a další části ostrého jádra.

## Skutečné a naoko

| Skutečné | Naoko |
|---|---|
| přenositelnost na jiný hosting | nezávislost na provozovateli v plném smyslu návrhu |
| zálohy a obnova | zápis do dvou ze tří úložišť |
| uzavřený přístup | |

## Hotovo, když

- Čistý stroj s Dockerem rozběhne demo podle návodu do patnácti minut.
- Přestěhování na druhý hosting podle návodu proběhlo a je zapsané, jak dlouho trvalo.
- Zátěž 30 telefonů projde bez chyb a s odezvou zápisu pod půl vteřiny.
- Kontrola zvenku nenajde nic dostupného bez kódu.
- Obnova ze zálohy je vyzkoušená.
- Seznam pro telefony je vyplněný s označením, co kdo vyzkoušel.

## Jak ověřit

- Skript zátěže a skript kontroly uzavřenosti v repozitáři, výsledky v pull requestu.
- Ruční průchod seznamem pro telefony.

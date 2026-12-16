# Demo

Stav: domluveno.

## Cíl

Předvést vizi radě města tak, aby ji nadchla. Demo má ukázat **všechny** nápady z [katalogu služeb](06-sluzby.md), ne výběr. Po úspěchu začne pilot s použitím hotových součástí.

Demo je **uzavřené**, jen pro pozvané.

## Čtyři plochy a jeden společný zážitek

- **Web na plátně.** Nová tvář města s obsahem z dnešního webu.
- **Aplikace.** Stejná data v mobilu, klasický a obrázkový vzhled.
- **Průvodce okresem.** Moderní turistická prezentace celého Berounska.
- **Z vlastních mobilů.** QR kód na plátně, otevře se v prohlížeči bez instalace a registrace. Do deseti vteřin je radní uvnitř.
- **Společný okamžik.** Na plátně běží „displej z výkladu“ a živě ukazuje, co lidé v místnosti dělají: odhlasují otázku týdne, někdo nahlásí závadu, dva sousedi u stolu se přidají přes QR a pošlou si soukromou zprávu.

## Druhá instance

Demo ukáže i malou sousední instanci **Králův Dvůr**, ukázkovou a neoficiální. Je na ní vidět [federace](11-federace.md): občan Berouna je tam hned návštěvníkem a nabídky ze sousedství se míchají podle vzdálenosti.

## Jak je postavené

- **Sdílené.** Jednoduchý společný backend, lidé se opravdu vidí. Záznamy už mají tvar podle návrhu, aby se pod ně později dalo podsunout skutečné jádro.
- **Přepínač rolí.** Teenager, rodič, senior, turista, úřednice, trenér jedním klepnutím. Vlastní účet si založí, kdo chce.
- **Rentgen.** U každé obrazovky tlačítko, které ukáže, co se děje pod kapotou: jaký záznam vznikl, kdo ho podepsal, kde leží, co je veřejné. A poctivě řekne, co je zatím naoko.
- **Smyšlení obyvatelé,** aby demo nebylo prázdné, a tlačítko, které ho vrátí do čistého stavu.
- **Ověření jedním klepnutím,** jen naoko, aby bylo vidět, jak by to lidé dělali.
- **Medvěd se skutečnou AI** nad převzatým obsahem, s odkazem na zdroj, denním limitem a připravenými odpověďmi jako zálohou.
- **Skutečná otevřená data,** kde jsou dostupná. Zbytek smyšlený a tak i označený.

## Co nemusí být doopravdy

Kryptografie nemusí být v demu úplná. Technický návrh je součástí dema přes rentgen a tento repozitář, plná implementace přijde, až se lidé chytnou.

| V demu skutečné | V demu naoko |
|---|---|
| sdílená data mezi účastníky | ověření bankou a úřadem |
| příspěvky, nabídky, zprávy, hlasování jako funkce | tajnost hlasování |
| podpis záznamů klíčem v prohlížeči | šifrování zpráv mezi zařízeními, pokud se nestihne |
| Medvěd nad skutečným obsahem | platby |
| otevřená data o dopravě a místech | svědci, zrcadlení úložišť |

## Pravidla uzavřeného dema

- **Přístup jen pro pozvané.** Odkaz s kódem, stejný kód je v QR na plátně. Vyhledávače mají zákaz.
- **Veřejný je návrh a kód, ne obsah.** Převzatý obsah webu města v tomto repozitáři není. Je tu jen nástroj, který ho načte.
- **Žádná skutečná jména.** Smyšlení obyvatelé jsou smyšlení. Z úřední desky jen název dokumentu a odkaz.
- **Všude „neoficiální“.** Aby si demo nikdo nespletl s webem města.
- **U převzatého obsahu vždy odkaz na původní stránku.**

## Obsah webu města

Obsah se pro uzavřené demo převezme jednorázově z veřejně dostupných stránek města, pomalu a s rozestupy. Před pilotem je na místě dohoda s městem. Co o webu víme, je v [průzkumu veřejných dat](pruzkum/verejna-data.md): aktuality jdou přes RSS, kalendář akcí je čitelný, zbytek jen ručně nebo prohlížečem.

## Pojistky pro prezentaci

- Scénář pro přednášejícího.
- Nahraná záloha pro případ, že v zasedačce nepůjde wifi.
- Vyzkoušet na iPhonu i Androidu. Na iPhonu chodí upozornění jen aplikaci přidané na plochu.

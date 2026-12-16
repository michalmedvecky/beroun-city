# 11 Průvodce okresem

## Cíl

Moderní turistická prezentace celého Berounska, která návštěvníkovi bez účtu a bez instalace poradí, kam jít, podle toho, kdo je a jak přijel.

## Přečti si

- [docs/06-sluzby.md](../docs/06-sluzby.md) oddíl Průvodce
- [docs/pruzkum/verejna-data.md](../docs/pruzkum/verejna-data.md) kapitoly Turistický průvodce okresem Beroun, Doprava a Mapy a místa. Seznam 45 míst je tvůj výchozí obsah.

## Rozsah

1. **Plocha `/pruvodce`** s vlastním úvodem. Funguje bez účtu, anonymní identita vznikne sama.
2. **Data míst.** Převeď 45 ověřených míst a tras z průzkumu do záznamů: název, obec, druh, souřadnice, krátký vlastní text, pro koho se hodí, jak se tam dostat, odkaz na oficiální stránky. Texty napiš vlastní, nepřebírej je z cizích webů. Nástroj na načtení patří do `tools/import`, data do `data/` nebo jako seed, podle licence.
3. **Fotky** z Wikimedia Commons, jen s volnou licencí. U každé autor, licence a odkaz. Místa bez fotky dostanou ilustraci z `packages/ui`, ne cizí obrázek.
4. **Skupiny návštěvníků:** rodiny s dětmi, pěší, cyklisté, vodáci, senioři, historie, výlet vlakem z Prahy. Volba skupiny přeskládá úvod, tipy i mapu.
5. **Mapa** celého okresu v MapLibre s podkladem z OpenStreetMap, vrstvy podle druhu míst, trasy. Uvedení zdroje mapy je povinné.
6. **Hotové výlety.** Aspoň dva pro každou skupinu: půldenní a celodenní, s pořadím zastávek, délkou, náročností a dopravou.
7. **Jak se tam dostat.** Spojení veřejnou dopravou z dat balíku 04, zvlášť vlak z Prahy. Kde data nejsou, odkaz na vyhledání spojení.
8. **Detail místa:** fotky, text, praktické údaje, co je poblíž, akce v okolí z kalendáře, odznak k získání (balík 10, až bude).
9. **Uložit si** místa a výlety do zařízení. Sdílet odkazem.
10. **Jazyky.** Česky a anglicky, přepínač připrav i pro němčinu.
11. **Zeptej se Medvěda** jako vstup z každé stránky (odpovědi dodá balík 12, tady jen místo).
12. **Offline.** Uložený výlet včetně textů jde otevřít bez signálu. Mapové dlaždice offline nejsou nutné.
13. Okres má přesné hranice. Křivoklát ani Zbiroh do něj nepatří, i když je turisté s Berounskem spojují. Můžeš je zmínit jako „za hranicí okresu“.

## Mimo rozsah

- Rezervace a prodej vstupenek.
- Návštěvnická karta destinační agentury a její partneři.
- Přebírání textů a fotek z turistických portálů.

## Skutečné a naoko

| Skutečné | Naoko |
|---|---|
| místa, souřadnice, fotky s licencí | otevírací doby, pokud nemají ověřený zdroj (pak jen odkaz) |
| mapa a trasy z otevřených dat | obsazenost a aktuální stav míst |
| spojení z jízdních řádů | |
| uložení do zařízení | |

## Hotovo, když

- Je vidět všech 45 míst na mapě i v seznamu a každé má zdroj.
- Každá fotka má autora a licenci viditelně u sebe a strojově v datech.
- Volba skupiny změní obsah úvodu a nabídne jiné výlety.
- První obrazovka se na mobilních datech načte do tří vteřin.
- Uložený výlet se otevře v režimu letadlo.
- Průvodce nikde nechce registraci.

## Jak ověřit

- Playwright: průchod pro dvě skupiny, detail místa, uložení a otevření offline, přepnutí jazyka.
- Skript, který projde data a selže, když některé fotce chybí autor nebo licence nebo místu zdroj.
- Lighthouse na mobilním profilu, výsledek do pull requestu.

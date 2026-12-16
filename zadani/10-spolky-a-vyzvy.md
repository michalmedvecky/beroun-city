# 10 Spolky a výzvy

## Cíl

Dostat lidi ven a k sobě. Spolky mají své místo, akce jeden kalendář a za skutečné věci venku jsou odznaky.

## Přečti si

- [docs/06-sluzby.md](../docs/06-sluzby.md) oddíly Spolky a kalendář a Výzvy a odznaky
- [docs/02-identita.md](../docs/02-identita.md) části o institucích, dětech a anonymní identitě
- [docs/pruzkum/verejna-data.md](../docs/pruzkum/verejna-data.md) kapitola Městské organizace a kultura

## Rozsah

### Spolky

1. **Prostor spolku:** popis, členové a role (trenér, člen, rodič), příspěvky spolku, nábor s tlačítkem „chci se přidat“.
2. **Tréninky a docházka.** Opakované termíny, trenér odklepne docházku, rodič omluví dítě.
3. **Kroužky a tábory.** Přihláška dítěte rodičem, stav přihlášky, platba.
4. Spolek je instituce z balíku 03. Docházka a přihlášky dětí jsou vidět jen členům a rodičům.

### Kalendář

5. **Jeden kalendář** akcí města, spolků, muzea a kámošů z dat balíku 04 a ze záznamů uživatelů. Filtry: kdy, kde, pro koho, zdroj. Přes obě instance.
6. **Vytvořit akci** může ověřený člověk, spolek i instituce.
7. **Jdu taky.** U akce je vidět, kdo z kámošů jde. Počet ostatních jen číslem.
8. **Album po akci.** Kdo šel, může přidat fotky. Album má expiraci jako každý jiný záznam.
9. **Přidat do kalendáře v telefonu** souborem iCal.

### Výzvy a odznaky

10. **Odznak** je záznam vydaný pořadatelem nebo místem. Získává se skenem podepsaného kódu na místě nebo potvrzením pořadatele.
11. **Kód na místě** se mění v čase, aby nešel vyfotit a poslat. Podvržený nebo starý kód aplikace odmítne a řekne proč. Podpis a ověření použij z balíku 02.
12. **Anonymní identita odznaky sbírá.** Po ověření jí zůstanou.
13. **Výzvy:** sezónní řada odznaků s postupem, soutěž tříd a spolků s žebříčkem skupin. Žebříček jednotlivců nedělej.
14. **Sbírka** odznaků na profilu. Člověk volí, které jsou veřejné.
15. **Obrazovka pořadatele:** ukázat měnící se kód na telefonu nebo plátně. Hodí se pro prezentaci: odznak „byl jsem u toho“ pro radní.

### Berounské hodiny

16. **Nabídka dobrovolnické práce** od instituce nebo spolku: co, kdy, kolik hodin.
17. **Potvrzení** odpracovaných hodin pořadatelem, kredit na účtu.
18. **Výměna kreditu** za odměnu od města (vstup na bazén, do muzea) jako karta s kódem.

## Mimo rozsah

- Skutečné platby za kroužky.
- Feed a příspěvky obecně (balík 05), jen vložení příspěvků spolku.
- Slevy podniků (balík 06).

## Skutečné a naoko

| Skutečné | Naoko |
|---|---|
| akce, účast, docházka, odznaky jako podepsané záznamy | platby za kroužky |
| ověření měnícího se kódu | odměny za hodiny |
| akce z otevřených dat se zdrojem | šifrování údajů o dětech |
| pravidla viditelnosti pro členy a rodiče | |

## Hotovo, když

- Akce z muzea, z webu města a od uživatele jsou v jednom kalendáři, každá se zdrojem.
- „Jdu taky“ jednoho kámoše se druhému ukáže bez obnovení stránky.
- Odznak jde získat anonymní identitou skenem kódu z plátna. Minutu starý kód neprojde.
- Docházku dítěte nevidí nikdo mimo spolek a rodiče, ani přes rozhraní serveru.
- Kredit za hodiny vznikne jen po potvrzení pořadatelem.

## Jak ověřit

- Playwright: přihláška dítěte rodičem, docházka, „jdu taky“ ve dvou oknech, odznak platným a prošlým kódem, hodiny a výměna kreditu.
- Test serveru na viditelnost docházky.

# 08 Každý den

## Cíl

Důvod otevřít aplikaci každé ráno: za 30 vteřin vím, co se dnes týká mě a mojí ulice. A drobnosti s městem vyřídím na pár klepnutí.

## Přečti si

- [docs/06-sluzby.md](../docs/06-sluzby.md) oddíly Dnes v Berouně, Úřad (hlášení závad), Peněženka a Vítej v Berouně
- [docs/05-soukromi.md](../docs/05-soukromi.md) oddíl Poloha
- [docs/pruzkum/verejna-data.md](../docs/pruzkum/verejna-data.md) kapitoly Doprava a Mapy a místa

## Rozsah

### Dnes v Berouně

1. **Ranní přehled** jako úvodní obrazovka aplikace: svoz odpadu na mojí ulici, uzavírky, nejbližší vlaky a autobusy, akce dne, otázka týdne, co nového u kámošů. Má konec, vejde se na dvě obrazovky.
2. **Moje ulice.** Člověk si vybere ulici z registru adres (data z balíku 04). Uložená je jen v zařízení a v nastavení identity, veřejná není. Přehled podle ní vybírá svoz, uzavírky, závady a nabídky poblíž.
3. **Doprava.** Odjezdy z berounských zastávek a nádraží z dat balíku 04. Když je dostupné zpoždění, ukaž ho, jinak jen jízdní řád a řekni to.
4. **Krizová upozornění.** Záznam vydává role města. V aplikaci se ukáže nahoře nad vším, na displeji přes celou plochu. Úrovně: informace, pozor, nebezpečí. Upozornění má konec platnosti.
5. **Víkend a týden.** V pátek karta „co o víkendu“, v neděli „týden v Berouně“. V demu jdou obě vyvolat kdykoli přepínačem dne.
6. **Upozornění v telefonu** přes web push pro krizová upozornění a ranní přehled. Na iPhonu jen u aplikace přidané na plochu, rozhraní to vysvětlí.

### Závady

7. **Nahlásit závadu:** fotka, místo na mapě, druh, krátký popis. Tři klepnutí od otevření po odeslání.
8. **Veřejná mapa závad** se stavem: nahlášeno, převzato, vyřešeno. Ostatní můžou přidat „taky mi to vadí“.
9. **Pracoviště:** člen instituce závadu převezme, změní stav a napíše veřejnou odpověď. Zapoj to do fronty úředníka z balíku 07, pokud už existuje, jinak vlastní jednoduchý seznam.
10. Závada je veřejný záznam s přesným místem závady, ne s polohou člověka.

### Peněženka

11. **Parkování ve městě:** výběr zóny, SPZ, doba, „zaplatit“, běžící lístek s odpočtem a prodloužením.
12. **Poplatky** za psa a odpad s připomínkou před splatností a „zaplatit“.
13. **Průkazky:** knihovna a vstupy jako karta s kódem k ukázání.
14. Peněženka je dostupná od stupně návštěvník (parkování) a bydlí v Berouně (poplatky, průkazky).

### Vítej v Berouně

15. **Průvodce pro nově přistěhovalé:** krátká řada kroků (ověř se, nastav ulici, najdi lékaře a školu, přidej se ke spolku, pozdrav sousedy) s odkazy do ostatních funkcí. Co ještě neexistuje, odkazuje na rozcestí.

## Mimo rozsah

- Skutečné platby a napojení na parkovací systém města.
- Slevová karta a podniky (balík 06).
- Rezervace termínu na úřadě (balík 07).

## Skutečné a naoko

| Skutečné | Naoko |
|---|---|
| závady, upozornění, lístky jako podepsané záznamy | platby |
| jízdní řády a adresy z otevřených dat | svoz odpadu a uzavírky, pokud pro ně balík 04 nenašel zdroj |
| web push | zůstatek, poplatky a průkazky |
| výběr podle ulice v klientovi | stav závad u smyšlených hlášení |

## Hotovo, když

- Přehled se liší podle zvolené ulice a role.
- Závada nahlášená z jednoho telefonu je do pár vteřin na mapě v druhém i na displeji.
- Krizové upozornění vydané rolí města se objeví všem bez obnovení stránky. Jiná role ho vydat nemůže.
- U každého údaje z otevřených dat je zdroj. U smyšleného je napsáno, že je smyšlený.
- Lístek na parkování po vypršení sám skončí.

## Jak ověřit

- Playwright: nastavení ulice a přehled, nahlášení závady ve dvou oknech, vydání upozornění, koupě a vypršení lístku se zrychleným časem.
- Ručně: upozornění na iPhonu s aplikací na ploše a na Androidu.

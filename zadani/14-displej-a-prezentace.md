# 14 Displej a prezentace

## Cíl

Společný okamžik v zasedačce. Na plátně je živě vidět, co lidé v místnosti právě dělají, a přednášející má vše, co potřebuje, aby prezentace dopadla dobře i při potížích.

## Přečti si

- [docs/08-demo.md](../docs/08-demo.md) celé
- [docs/11-federace.md](../docs/11-federace.md) oddíl V demu
- [docs/04-duvera-a-sprava.md](../docs/04-duvera-a-sprava.md)
- [zadani/README.md](README.md) oddíl Co je hotové demo

## Rozsah

### Displej

1. **Plocha `/displej`** pro plátno a výklad, bez ovládání, čitelná z deseti metrů.
2. **Vstup pro místnost.** Velký QR kód s odkazem včetně přístupového kódu a počet lidí, kteří jsou uvnitř.
3. **Živé dění** ze serveru: nová identita, hlas v otázce týdne (jen počet), nahlášená závada na mapě, nový příspěvek, dva lidé se stali kámoši, odeslaná soukromá zpráva (jen že vznikla, bez obsahu a bez jmen), získaný odznak, nabídka. Každá událost krátkou animací, s ohledem na omezení pohybu.
4. **Režim výkladu.** Bez prezentace displej střídá: dnešní akce, odjezdy, otázku týdne, upozornění. Krizové upozornění přebije vše.
5. **Soukromí na plátně.** Displej ukazuje jen veřejné záznamy. Přezdívky ano, nic neveřejného.

### Federace

6. **Pohled na dvě města.** Beroun a Králův Dvůr vedle sebe: vzájemné uznání, kdo je komu svědkem, tok událostí obou instancí.
7. **Předvedení:** občan Berouna se přepne do Králova Dvora a je tam návštěvníkem. Displej ukáže, jaké potvrzení si města vyměnila a co si nevyměnila.

### Správa a důvěra

8. **Obrazovka „kdo to drží“:** klíč města a jeho držitelé, pověření provozovatele s datem konce, svědci, kopie. Tlačítko „odebrat pověření provozovateli“ předvede, co se stane: zápisy se zastaví, čtení běží dál, nové pověření je obnoví. Podpisy pověření jsou v demu skutečné, držitelé a tokeny naoko.

### Pro přednášejícího

9. **Ovládání prezentace** na skryté cestě chráněné vlastním kódem: přepnutí scény displeje, vydání krizového upozornění, spuštění otázky týdne, snížení prahů, zrychlení času, reset.
10. **Reset** jedním tlačítkem do výchozího stavu během půl minuty. Připojené telefony se samy vrátí na začátek.
11. **Scénář** `docs/prezentace.md`: patnáct minut po krocích, kdo co dělá, co je na plátně, co mají radní udělat na mobilech, co říct k rentgenu. Varianta na pět minut.
12. **Záloha bez sítě.** Nahraný průchod scénářem jako video a režim, kdy demo běží celé z notebooku přednášejícího na jeho vlastním hotspotu. Návod ve scénáři.
13. **Kontrola před prezentací:** stránka se stavem všeho, na čem demo stojí (server, AI, data, push, čas od resetu).

### Dotažení celku

14. **Přehled rentgenu.** Stránka, která vypíše všechny popisy rentgenu pohromadě: co je v demu skutečné a co naoko. Funkce bez popisu je chyba, kterou nahlas příslušnému balíku.
15. **Průchod celým demem** podle „Co je hotové demo“ ve všech rolích. Nalezené chyby oprav, pokud jsou drobné, jinak je zapiš jako úkoly.
16. **Rozcestí** aplikace: zkontroluj, že každá služba z katalogu je dosažitelná a nic nevede do prázdna.

## Mimo rozsah

- Nové služby.
- Skutečné zrcadlení úložišť a skuteční svědci.

## Skutečné a naoko

| Skutečné | Naoko |
|---|---|
| živé události z místnosti | držitelé klíče a tokeny |
| podpis pověření a jeho odebrání | svědci a kopie |
| dvě instance a jejich uznání | výměna potvrzení mezi městy (zjednodušená) |
| reset | |

## Hotovo, když

- Třicet telefonů naráz a displej ukazuje události do dvou vteřin.
- Na displeji se nikdy neobjeví obsah soukromé zprávy ani neveřejný údaj.
- Odebrání pověření zastaví zápisy v celém demu a nové je obnoví.
- Reset vrátí vše včetně připojených telefonů.
- Scénář jde odehrát bez zásahu do kódu a bez internetu z notebooku.
- Přehled rentgenu nemá prázdné místo.

## Jak ověřit

- Playwright: deset souběžných oken dělá akce, displej je ukáže. Reset uprostřed.
- Zkouška scénáře nanečisto, čas a poznámky do pull requestu.
- Video zálohy přiložené mimo git, v pull requestu odkaz, kde leží.

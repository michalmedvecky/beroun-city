# 13 Web města

## Cíl

Nová tvář města na plátně: stejný obsah jako dnešní web, ale člověk najde, co hledá, na první pokus. Je to první věc, kterou rada uvidí.

## Přečti si

- [docs/00-vize.md](../docs/00-vize.md), [docs/08-demo.md](../docs/08-demo.md) oddíly Čtyři plochy a Obsah webu města
- [docs/06-sluzby.md](../docs/06-sluzby.md) oddíly Úřad a Rozhraní
- [docs/pruzkum/verejna-data.md](../docs/pruzkum/verejna-data.md) kapitoly Web města, Peníze a rozhodování města a Rejstříky

## Rozsah

1. **Plocha `/`** pro velkou obrazovku i mobil. Čte převzatý obsah z balíku 04 a živé záznamy platformy. Vlastní kopii obsahu si nedělá.
2. **Úvod podle potřeb, ne podle úřadu:** „potřebuju vyřídit“, „co se děje“, „chci se zeptat“, „jsem tu na výletě“. Pod tím aktuality, nejbližší akce, otázka týdne a krizové upozornění, pokud platí.
3. **Hledání s okamžitou odpovědí** přes všechno: stránky, životní situace, formuláře, kontakty, akce, veřejné dotazy. Výsledky při psaní, snese překlepy a chybějící diakritiku. Vedle výsledků nabídka „zeptat se Medvěda“ (balík 12).
4. **Životní situace** jako krátké návody: co potřebuju, kam jít, kolik to stojí, formulář, kontakt. Vždy s odkazem na původní stránku.
5. **Adresář úřadu:** odbory, co řeší, kontakty a úřední hodiny z převzatého obsahu. U odboru tlačítko „zeptat se“ a jeho rychlost odpovědí (balík 07).
6. **Aktuality a akce** z převzatého obsahu i z platformy, se zdrojem.
7. **Úřední deska:** název, datum, odkaz na originál. Nic víc.
8. **Město v číslech:** smlouvy a zakázky z Hlídače státu podle dat balíku 04. U každého údaje zdroj s odkazem.
9. **Organizace města** (knihovna, muzeum, kulturní centrum, sportoviště) s kontakty a odkazem na jejich prostor na platformě.
10. **Povinné informace** jako obyčejná přehledná sekce v patičce: seznam s odkazy na původní stránky.
11. **Propojení s aplikací.** Kde web nabízí akci (zeptat se, nahlásit závadu, hlasovat), vede do `/app`. Na velké obrazovce k tomu ukáže QR kód.
12. **Označení.** Výrazně „neoficiální demo“ a u každé převzaté stránky „převzato z“ s odkazem a datem.
13. **Vzhled** vyjdi z `packages/ui` a z klikacího prototypu. Má působit jako město, ne jako úřad: velké fotky s volnou licencí, málo textu, žádné rozbalovací nabídky o třech úrovních.

## Mimo rozsah

- Redakční systém a úpravy obsahu.
- Převzetí obsahu (balík 04) a turistická část (balík 11, jen na ni odkaž).
- Formuláře k vyplnění na webu.

## Skutečné a naoko

| Skutečné | Naoko |
|---|---|
| převzatý obsah se zdrojem | aktuálnost (stav ke dni převzetí, je to napsané) |
| hledání | |
| živé záznamy platformy na úvodu | |
| data o hospodaření se zdrojem | |

## Hotovo, když

- Deset běžných úkolů (například vyřídit občanku, poplatek za psa, kontakt na odbor dopravy, kdy je otevřeno, co je o víkendu) jde splnit nejvýš na tři klepnutí nebo jedním hledáním. Seznam úkolů je v testech.
- Hledání vrací výsledky do 200 ms po dopsání a zvládne dotaz bez diakritiky.
- Každá převzatá stránka má odkaz na originál.
- Z úřední desky není v demu nic než název, datum a odkaz.
- Web vypadá dobře na plátně 1920 px i na mobilu 360 px.

## Jak ověřit

- Playwright: deset úkolů, hledání s překlepem, přechod do aplikace.
- Kontrola přístupnosti automatickým nástrojem, výsledek do pull requestu.
- Snímky úvodu na plátně a mobilu v obou vzhledech do pull requestu.

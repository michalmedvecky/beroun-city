# 07 Zprávy a úřad

## Cíl

Soukromá domluva mezi lidmi a lidský kontakt s úřadem. Radní si mezi sebou pošlou zprávu a uvidí, jak by ji úřad vyřizoval.

## Přečti si

- [docs/06-sluzby.md](../docs/06-sluzby.md) oddíly Soukromé zprávy a Úřad, [docs/07-scenare.md](../docs/07-scenare.md) scénář 4, [docs/05-soukromi.md](../docs/05-soukromi.md)
- [průzkum protokolu a jádra](../docs/pruzkum/technologie-protokol-a-jadro.md), kapitola o MLS

## Rozsah

### Soukromé zprávy

1. **Konverzace** dvou lidí a skupiny. Otevírá se z profilu kámoše, z nabídky (balík 06) a ze spolku.
2. **Zprávy mizí po 30 dnech.** Rozhraní to říká předem.
3. **Šifrování.** Nejdřív si vyhraď dva dny na zkoušku skutečného šifrování mezi zařízeními přes MLS s knihovnou v TypeScriptu. Když v té době poběží spolehlivě ve dvou prohlížečích včetně Safari na iPhonu, použij ho. Když ne, zprávy jdou přes server nešifrované a rentgen to říká jasně. Výsledek zkoušky zapiš do poznámek.
4. **Rozhraní pro ostatní balíky:** otevřít konverzaci navázanou na věc, vložit do ní kartu (nabídka, QR platba, přesné místo).

### Úřad

5. **Zeptej se radnice.** Veřejný dotaz s veřejnou odpovědí. Seznam dotazů, hledání, stav. Výchozí volba při oslovení úřadu.
6. **Případ.** Soukromá konverzace s institucí, se stavem otevřeno a uzavřeno. Maže se 30 dní po uzavření.
7. **Výběr odboru.** Občan vybere téma a klient napoví odbor. Bez AI na serveru.
8. **Pracoviště úředníka.** Obrazovka pro člena instituce: fronta dotazů a případů, odpověď, předání kolegovi, uzavření. Občan vidí „Petr, Odbor dopravy“.
9. **Výměna úředníka.** Správce instituce odebere člena a přidá nového. Odebraný nové zprávy nevidí, nový vidí rozdělané případy. Rentgen vysvětlí přegenerování klíčů a úřední zařízení.
10. **Rychlost odpovědí.** Veřejný přehled po odborech.
11. **Rezervace termínu a stav žádosti** jako předvedení: výběr termínu, potvrzení, připomínka typu „za měsíc ti končí občanka“.
12. **Pozvat Medvěda** do konverzace jako viditelného člena (odpovědi dodá balík 12, tady jen místo v rozhraní).

## Mimo rozsah

- Záloha zpráv.
- Napojení na spisovou službu úřadu.
- Adresář úřadu a vyhledávání v dokumentech (balík 13).

## Skutečné a naoko

| Skutečné | Naoko |
|---|---|
| zprávy mezi skutečnými účastníky dema | měnící se schránky, které skrývají, kdo si s kým píše |
| mazání po 30 dnech (v demu zrychlitelné) | úřední zařízení |
| veřejné dotazy, případy, role v instituci | rezervace a stav žádosti |
| šifrování, pokud zkouška vyjde | šifrování, pokud nevyjde |

## Hotovo, když

- Dva lidé v místnosti si pošlou zprávu a nikdo třetí ji v rozhraní nevidí.
- Občan položí veřejný dotaz, úřednice odpoví ze svého pracoviště, odpověď je dohledatelná.
- Po odebrání ze seznamu členů ztratí úředník přístup k novým zprávám instituce.
- Rentgen u zpráv říká pravdivě, zda jsou v demu šifrované.
- Anonymní identita psát nemůže.

## Jak ověřit

- Playwright ve třech oknech: občan, úřednice, správce instituce. Dotaz, případ, výměna člena.
- Test mazání se zrychleným časem.

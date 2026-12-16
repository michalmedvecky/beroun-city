# 05 Dění

## Cíl

Místo, kam člověk několikrát týdně nakoukne, zjistí, co se děje, a odejde. Žádné nekonečné scrollování.

## Přečti si

- [docs/06-sluzby.md](../docs/06-sluzby.md) oddíl Dění, [docs/07-scenare.md](../docs/07-scenare.md) scénář 2, [docs/00-vize.md](../docs/00-vize.md) oddíl Zdravá návykovost
- klikací prototyp v [prototypy/](../prototypy/), obrazovka Dění v obou vzhledech

## Rozsah

1. **Feed** se záložkami: vše, radnice, akce, kámoši, turisti.
2. **Od koho chci příspěvky.** Zdroje (radnice a městské organizace, spolky, podniky, kámoši, kámoši kámošů, převzaté z jiných sítí, turisti) se zapínají jedním klepnutím. Řazení: od nejnovějšího, nebo co končí nejdřív.
3. **Recept.** Nastavení zdrojů a řazení je veřejný záznam. Feed se podle něj skládá v klientovi. U dítěte recept nastavuje a zamyká rodič.
4. **Proč to vidím** u každého příspěvku, slovy.
5. **Konec feedu.** Po posledním příspěvku je konec a přívětivá věta.
6. **Nový příspěvek.** Text, fotka nebo krátké video, kam patří, kdy má zmizet. Výchozí expirace podle typu.
7. **Příběhy.** Kolečka nahoře, zobrazení na celou obrazovku, samy se přepínají, mizí za 24 hodin. Řídí se stejným receptem.
8. **Dva vzhledy.** Klasický: hlavně text, menší náhledy. Obrázkový: fotky a video přes celou kartu, textové příspěvky jako barevné karty.
9. **Reakce** a „poslat kámošům“.
10. **Moderace v rozhraní.** Příspěvek se štítkem je schovaný za upozornění s důvodem a jde rozbalit. U dítěte podle nastavení rodiče skrytý úplně. Autor vidí štítek a může se odvolat. Stažený příspěvek ukazuje jen veřejný důvod.
11. **Expirace.** U příspěvku je vidět, kdy zmizí. Autor může vlastní příspěvek smazat hned.
12. **Převzetí z jiné sítě.** Průchod „propojit účet“ naoko a tlačítko v demu, které převzatý příspěvek se značkou #brana vytvoří. Je u něj uveden původ.
13. **„Jen pro kámoše“** výslovně říká, že u dospělých jde o filtr, ne o soukromí.

## Mimo rozsah

- Samotné rozhodování moderátora (balík 12 vydává štítky). Pro vývoj si udělej zástupku, která označí příspěvky podle seznamu slov.
- Soukromé zprávy (balík 07).

## Skutečné a naoko

| Skutečné | Naoko |
|---|---|
| příspěvky, příběhy, reakce jako podepsané záznamy | propojení s Instagramem |
| recept a skládání feedu v klientovi | šifrování příspěvků dětí |
| expirace a mazání | video: zpracování jen základní |
| štítky a jejich zobrazení | |

## Hotovo, když

- Vypnutí zdroje okamžitě změní feed i příběhy a „proč to vidím“ tomu odpovídá.
- Příspěvek z jednoho telefonu se do dvou vteřin objeví na druhém.
- Příspěvek se štítkem je schovaný, ne smazaný.
- Dětský účet nemůže změnit recept zamčený rodičem.
- Anonymní identita může číst, ale ne psát, a rozhraní jí řekne proč.
- Oba vzhledy fungují na 360 px.

## Jak ověřit

- Playwright: napsání příspěvku s fotkou a expirací, vypnutí zdroje, rozbalení označeného příspěvku, průchod příběhy, dětský účet.
- Test skládání feedu podle receptu jako čisté funkce.

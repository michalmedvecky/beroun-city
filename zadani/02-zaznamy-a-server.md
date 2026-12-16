# 02 Záznamy a server

## Cíl

Dát všem ostatním balíkům jednu smlouvu: jak vypadá záznam, jak se podepisuje, jak se ukládá a čte. Záznamy mají tvar podle návrhu, aby se pod ně později dalo podsunout skutečné jádro.

## Přečti si

- [docs/01-principy.md](../docs/01-principy.md), [docs/03-zaznamy-a-jadro.md](../docs/03-zaznamy-a-jadro.md), [docs/05-soukromi.md](../docs/05-soukromi.md), [docs/11-federace.md](../docs/11-federace.md)
- [docs/09-technologie.md](../docs/09-technologie.md), oddíl „Kde standardy návrhu nestačí“
- [docs/slovnicek.md](../docs/slovnicek.md)
- [průzkum protokolu a jádra](../docs/pruzkum/technologie-protokol-a-jadro.md), kapitola o AT Protocolu

## Rozsah

### `packages/records`

1. **Obálka záznamu.** Typ, instance, autor (identita), klíč zařízení, čas vytvoření, expirace, třída viditelnosti (veřejné, šifrované, neveřejné), tělo, podpis. Otisk záznamu je jeho adresa.
2. **Schémata** pro všechny typy. Piš je tak, aby šla později převést na lexikony AT Protocolu: pojmenování typů ve tvaru obrácené domény, jen datové typy, které lexikony znají. Výchozí seznam, doplň podle potřeby ostatních balíků:
   - identita, klíč zařízení, revokace klíče, potvrzení, kámošství
   - instituce, členství, pověření, uznání instance
   - příspěvek, příběh, reakce, štítek, stažení
   - nabídka, výměna, povolenka
   - obálka zprávy, případ, veřejný dotaz, odpověď
   - vyhlášení hlasování, vydání lístku, hlas, návrh občanů, podpis návrhu, závazek „co s tím uděláme“
   - akce, účast, spolek, výzva, odznak
   - hlášení závady, místo, převzatý obsah
   - seznam (checkpoint)
3. **Podpis a ověření.** Klíč Ed25519 ve WebCrypto, nevyvezitelný, uložený v prohlížeči. Stejný kód ověřuje podpis na serveru. Kanonická podoba záznamu pro podpis.
4. **Ověření schématu** v klientovi i na serveru ze stejné definice.

### `apps/server`

5. **Příjem.** Přijme záznam, ověří schéma, podpis, platnost klíče a oprávnění podle stupně identity, uplatní limity a uloží.
6. **Čtení.** Dotazy podle typu, autora, instance, času, hrubé polohy. Stránkování.
7. **Soubory.** Nahrání a čtení fotek a krátkých videí pod otiskem. Rozhraní úložiště se dvěma implementacemi: disk a S3 kompatibilní.
8. **Živé změny.** Proud nových záznamů přes Server-Sent Events, s filtrem podle typu a instance.
9. **Seznam.** Jednou za minutu úloha vydá podepsaný seznam otisků přijatých záznamů a uloží ho jako soubor. Čas platnosti záznamu je čas zařazení do seznamu.
10. **Expirace a úklid.** Po expiraci se záznam nevrací ve čtení. Po další lhůtě (nastavitelné) se smaže tělo i soubory a zůstane otisk.
11. **Instance.** Každý záznam patří instanci. Dvě instance, Beroun a Králův Dvůr, každá s vlastním klíčem instance. Čtení umí vrátit záznamy z více instancí naráz.
12. **Klíče agentů.** Moderátor, konektory a asistent mají vlastní klíče a zapisují jen typy, které jim patří.
13. **Klientská knihovna.** Jedno místo, přes které klient vytváří, podepisuje, odesílá a čte záznamy a odebírá změny. Po každém vytvoření předá záznam rentgenu.

## Mimo rozsah

- Skutečný server AT Protocolu, zrcadlení do více úložišť, svědci.
- Šifrování obsahu zpráv (balík 07 dostane jen typ obálky).
- Obrazovky.

## Skutečné a naoko

| Skutečné | Naoko |
|---|---|
| podpis v prohlížeči a ověření na serveru | zápis do dvou ze tří úložišť |
| minutový seznam otisků | svědci |
| expirace a mazání | studená kopie |
| oprávnění podle stupně | klíč města rozdělený mezi držitele (v demu jeden klíč v proměnné prostředí) |

## Hotovo, když

- Záznam s neplatným podpisem, neznámým typem nebo od identity bez oprávnění server odmítne se srozumitelnou chybou.
- Klient vytvoří záznam jedním voláním knihovny a druhý klient ho do dvou vteřin uvidí přes živé změny.
- Po expiraci záznam zmizí ze čtení, po lhůtě zmizí tělo a otisk zůstane v seznamu.
- Dotaz přes obě instance vrátí záznamy obou a u každého je vidět, odkud je.
- V `packages/records` je čitelný přehled všech typů s příkladem.

## Jak ověřit

- Jednotkové testy podpisu, kanonické podoby, schémat a oprávnění.
- Test příjmu a čtení proti skutečné databázi v paměti.
- Test úklidu se zrychleným časem.
- Playwright: dvě okna, v jednom vznikne záznam, ve druhém se objeví.

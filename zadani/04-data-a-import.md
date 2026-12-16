# 04 Data a import

## Cíl

Naplnit demo: skutečným obsahem města, otevřenými daty a smyšlenými obyvateli, aby žádná obrazovka nebyla prázdná. A umět to celé jedním příkazem vrátit do výchozího stavu.

## Přečti si

- [docs/08-demo.md](../docs/08-demo.md), oddíly o pravidlech a obsahu webu města
- [průzkum veřejných dat](../docs/pruzkum/verejna-data.md), celý
- AGENTS.md, oddíl Data a soukromí

## Rozsah

### Obsah webu města (`tools/import`)

1. **Aktuality** z RSS.
2. **Kalendář akcí.**
3. **Ostatní veřejné stránky** (odbory a kontakty, životní situace, formuláře, organizace města, turistické informace) nástrojem, který stránky otevírá v prohlížeči jako běžný návštěvník: jedna stránka po druhé, s rozestupem nejméně tři vteřiny, bez souběhu, jednorázově. Výsledek ukládá do `data/`.
4. **Úřední deska a usnesení:** jen název dokumentu, datum a odkaz. Žádný text, žádná jména.
5. Každá převzatá položka nese adresu zdroje a čas převzetí.
6. Převod do záznamů typu „převzatý obsah“, podepsaných klíčem konektoru.

### Otevřená data

7. **Doprava:** jízdní řády pražské integrované dopravy pro linky přes Beroun a okres, a polohy či zpoždění, pokud je rozhraní dostupné. Klíč k rozhraní v proměnné prostředí.
8. **Adresy** města z registru adres, pro „Moje ulice“ a hrubou polohu.
9. **Místa** z OpenStreetMap: body zájmu, hřiště, lavičky, parkoviště, nabíječky, trasy.
10. **Hospodaření města** z Hlídače státu: smlouvy a zakázky. U každého údaje zdroj s odkazem, bez výjimky.
11. **Kalendář muzea** z jeho veřejného kalendáře.
12. U každého zdroje dodrž licenci a podmínky z průzkumu. Co průzkum označil jako neověřené, ověř před použitím v dokumentaci zdroje.

### Smyšlený svět (`tools/seed`)

13. **Obyvatelé.** Aspoň 60 smyšlených lidí napříč věkem, se stupni a vazbami, v obou instancích. Jména zjevně smyšlená, žádná podobnost se skutečnými lidmi z města.
14. **Instituce.** Odbory úřadu, škola, knihovna, tři spolky, pět podniků. Skutečné názvy městských institucí jsou v pořádku, lidé v nich jsou smyšlení.
15. **Obsah.** Pro každou službu z katalogu tolik záznamů, aby vypadala živě: příspěvky, příběhy, nabídky, akce, hlasování, návrhy, závady, výzvy.
16. **Králův Dvůr.** Menší sada pro druhou instanci a vzájemné uznání obou instancí.
17. **Reset.** `pnpm reset` vrátí databázi a soubory do výchozího stavu a převzatý obsah nechá být.
18. Časy v datech jsou vztažené k okamžiku resetu, aby „zítřejší akce“ byla vždy zítra.

## Mimo rozsah

- Obrazovky.
- Turistická místa okresu (balík 11 má vlastní data).
- Jakékoli zveřejnění převzatého obsahu mimo demo.

## Skutečné a naoko

| Skutečné | Naoko |
|---|---|
| obsah webu města, doprava, adresy, místa, smlouvy | obyvatelé a všechno, co vytvořili |
| zdroj a odkaz u každé položky | uzavírky, svoz po adresách a další data, která otevřeně neexistují |

Co je smyšlené, je v datech označené, aby to rozhraní umělo ukázat.

## Hotovo, když

- Po `pnpm seed` má každá služba z katalogu obsah v obou vzhledech.
- V `data/` je převzatý obsah a v gitu po něm není stopa. Kontrola v CI selže, kdyby se tam dostal.
- Žádný záznam neobsahuje skutečné jméno člověka z úřední desky ani z usnesení.
- Import jde spustit znovu, aniž by vznikaly duplicity.
- `pnpm reset` trvá do jedné minuty.
- V `tools/import/README` je u každého zdroje licence, podmínky a co se z něj bere.

## Jak ověřit

- Testy převodu na vzorových stránkách uložených v testech (vlastní vzory, ne kopie webu města).
- Test, že import dodržuje rozestupy a nikdy neběží souběžně.
- Test, že seed je opakovatelný a časy jsou vztažené k resetu.

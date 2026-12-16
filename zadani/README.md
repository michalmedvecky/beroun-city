# Zadání pro agenty

Demo je rozdělené na 15 balíků práce. Každý balík je samostatné zadání pro jednoho agenta a končí jedním pull requestem. Společná pravidla jsou v [AGENTS.md](../AGENTS.md).

## Balíky

| Č. | Balík | Co přinese | Potřebuje |
|---|---|---|---|
| 01 | [Základ](01-zaklad.md) | kostra repozitáře, vzhled, plochy, přístup na kód, rentgen | nic |
| 02 | [Záznamy a server](02-zaznamy-a-server.md) | schémata, podpis, příjem a čtení, živé změny, expirace, instance | 01 |
| 03 | [Identita](03-identita.md) | anonymní identita, stupně, ověření naoko, kámoši, instituce, role | 02 |
| 04 | [Data a import](04-data-a-import.md) | obsah webu města, otevřená data, smyšlení obyvatelé, reset | 02 |
| 05 | [Dění](05-deni.md) | příspěvky, příběhy, feed, moderace, dva vzhledy | 03 |
| 06 | [Sousedé](06-sousede.md) | nabídky, parkování, nabíjení, podniky a karta | 03 |
| 07 | [Zprávy a úřad](07-zpravy-a-urad.md) | soukromé zprávy, případy, veřejné dotazy, pracoviště úředníka | 03 |
| 08 | [Každý den](08-kazdy-den.md) | Dnes v Berouně, moje ulice, závady, peněženka | 03, 04 |
| 09 | [Rozhodování](09-rozhodovani.md) | hlasování, otázka týdne, rozpočet, návrhy občanů | 03 |
| 10 | [Spolky a výzvy](10-spolky-a-vyzvy.md) | spolky, kalendář, jdu taky, odznaky, berounské hodiny | 03, 04 |
| 11 | [Průvodce okresem](11-pruvodce.md) | turistický průvodce celým okresem | 04 |
| 12 | [Medvěd](12-medved.md) | asistent textem i hlasem, moderátor, napojení cizích asistentů | 04 |
| 13 | [Web města](13-web-mesta.md) | nová tvář města s převzatým obsahem a vyhledáváním | 04 |
| 14 | [Displej a prezentace](14-displej-a-prezentace.md) | displej na plátno, federace s Královým Dvorem, scénář | 05 až 13 |
| 15 | [Nasazení](15-nasazeni.md) | kontejner, provoz, zátěž, zkouška na telefonech | průběžně |

## Pořadí

```
1. vlna:  01
2. vlna:  02
3. vlna:  03, 04            (souběžně)
4. vlna:  05 až 13          (souběžně)
5. vlna:  14
průběžně: 15 (od 2. vlny)
```

Ve 4. vlně běží devět balíků naráz. Aby si nepřekážely:

- Každý balík má v klientovi vlastní složku `apps/web/src/features/<nazev>` a na serveru `apps/server/src/features/<nazev>`.
- Do společných míst (schémata, navigace, vzhled) sahá jen balík, kterému patří. Ostatní o změnu žádají v poznámkách nebo malým samostatným pull requestem.
- Navigaci a rozcestí zavádí balík 01 tak, aby se nová funkce přidávala jedním řádkem v jednom souboru.

## Jak zadání číst

Každé zadání má stejné části:

- **Cíl:** k čemu balík je.
- **Přečti si:** dokumenty návrhu, které se ho týkají.
- **Rozsah:** co má vzniknout.
- **Mimo rozsah:** co nedělat.
- **Skutečné a naoko:** co má v demu opravdu fungovat a co stačí předvést. Totéž musí říkat rentgen.
- **Hotovo, když:** podmínky přijetí.
- **Jak ověřit:** co má projít a co si má člověk vyzkoušet.

## Co je hotové demo

1. Radní naskenuje QR kód, vybere si roli a do deseti vteřin je uvnitř.
2. Projde každou službu z [katalogu](../docs/06-sluzby.md) a u každé si rentgenem zjistí, jak funguje a co je naoko.
3. Na plátně vidí, co ostatní v místnosti právě dělají.
4. Přepne se do Králova Dvora a vidí federaci.
5. Demo jde jedním příkazem vrátit do výchozího stavu.

## Poznámky

Otázky a rozpory zapisují agenti do [poznamky/](poznamky/). Zadavatel je tam najde pohromadě.

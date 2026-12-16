# 09 Rozhodování

## Cíl

Ukázat, že se město může lidí ptát často, levně a důvěryhodně: jeden ověřený člověk, jeden hlas, výsledek si přepočítá kdokoli a radnice pokaždé řekne, co s ním udělá.

## Přečti si

- [docs/06-sluzby.md](../docs/06-sluzby.md) oddíl Rozhodování
- [docs/07-scenare.md](../docs/07-scenare.md) scénář 5
- [docs/11-federace.md](../docs/11-federace.md) oddíl Regionální rozhodování
- [docs/pruzkum/technologie-sluzby-a-licence.md](../docs/pruzkum/technologie-sluzby-a-licence.md) část o hlasování

## Rozsah

1. **Hlasování** jako záznam instituce: otázka, možnosti, kdo smí hlasovat (stupeň, věk, instance), od kdy do kdy, kdy se zveřejní výsledek, do kdy instituce odpoví.
2. **Průchod hlasujícího** ve třech viditelných krocích: vyzvednu si lístek (účast je veřejná), odešlu hlas (volba je tajná), dostanu potvrzenku, podle které svůj hlas najdu v seznamu. V rozhraní to musí být jedno až dvě klepnutí, kroky ukáže rentgen.
3. **Lístek.** Server v demu vydá jednorázový lístek a hlas uloží odděleně od identity. Skutečný slepý podpis je vítaný, pokud ho stihneš spolehlivě v prohlížeči, povinný není. Ať to dopadne jakkoli, rentgen přesně říká, co server v demu vidí a co by neviděl v ostrém provozu.
4. **Seznam hlasů** veřejný a ke stažení. Kdokoli si výsledek přepočítá, v rozhraní tlačítkem „přepočítat u mě“.
5. **Výsledky.** Nejdřív od 20 hlasů. U otázky týdne hned po odhlasování, u rozpočtu po uzávěrce. Do té doby jen počet účastníků. Práh 20 je v nastavení, pro prezentaci s deseti lidmi jde snížit a rentgen ukazuje hodnotu, která platí.
6. **Otázka týdne.** Jedna týdně, karta do ranního přehledu a na displej. Živě se mění počet hlasů.
7. **Rozpočet.** Mládežnický a participativní: návrhy s částkou, hlasující rozdělí body, mládežnický je jen pro 12 až 18 let. Věk se bere z neveřejného potvrzení, ne z profilu.
8. **Návrhy občanů.** Ověřený člověk podá návrh, ostatní ho veřejně podpoří podpisem. Ukazatel k 200 podpisům. Po dosažení běží radnici 30 dnů na veřejnou odpověď. Práh je v nastavení stejně jako u výsledků.
9. **Co s tím uděláme.** Ke každému hlasování a návrhu nad prahem musí instituce připojit záznam. Když po termínu chybí, svítí u instituce veřejně jako dluh. Přehled dluhů a splněných závazků po institucích.
10. **Pracoviště** pro člena instituce: vypsat hlasování, odpovědět na návrh, zapsat závazek.
11. **Regionální hlasování** přes obě instance: jedna otázka, hlasují ověření z Berouna i Králova Dvora, výsledek dohromady i po městech.
12. **Poctivé omezení** napsané přímo u hlasování: není to pro volby ani referendum a proč.

## Mimo rozsah

- Druhý nezávislý vydavatel lístků a anonymní odeslání přes prostředníka. Jen je popiš v rentgenu.
- Belenios a jiné hotové hlasovací systémy.
- Schvalování návrhů radnicí před zveřejněním.

## Skutečné a naoko

| Skutečné | Naoko |
|---|---|
| jeden člověk jeden hlas podle identity | tajnost vůči serveru |
| veřejný seznam hlasů a přepočet v klientovi | druhý vydavatel a prostředník |
| prahy, uzávěrky, lhůty a dluhy | ověření věku (plyne z ověření naoko) |
| podpora návrhů jako podepsané záznamy | |

## Hotovo, když

- Druhý hlas stejné identity neprojde, ani z jiného zařízení téže identity.
- Anonymní identita a návštěvník hlasovat nemůžou a rozhraní řekne proč.
- Přepočet v klientovi dá stejný výsledek jako server a potvrzenka dohledá vlastní hlas.
- Pod prahem není výsledek vidět nikde, ani v odpovědi serveru.
- Po uplynutí lhůty bez závazku se u instituce objeví dluh, po zapsání zmizí. Jde to předvést zrychleným časem.
- Hlasování v místnosti je do pár vteřin vidět na displeji.

## Jak ověřit

- Playwright: hlasování v několika oknech přes práh, pokus o druhý hlas, podpora návrhu přes práh, zapsání závazku, regionální hlasování ve dvou instancích.
- Test serveru, že odpovědi pod prahem neobsahují rozdělení hlasů.

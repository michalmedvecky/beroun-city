# 03 Identita

## Cíl

Aby každý, kdo demo otevře, hned někým byl, a aby šlo ukázat celou cestu od anonymní identity po ověřeného občana, dítě s rodičem a úředníka v instituci.

## Přečti si

- [docs/02-identita.md](../docs/02-identita.md), [docs/07-scenare.md](../docs/07-scenare.md) scénář 1 a 4, [docs/11-federace.md](../docs/11-federace.md)
- [průzkum identity a klíčů](../docs/pruzkum/technologie-identita-a-klice.md), část o klíči v zařízení

## Rozsah

1. **Anonymní identita.** Při prvním otevření vznikne klíč zařízení a identita, bez jakéhokoli formuláře. Smí číst, ukládat si nastavení a sbírat odznaky.
2. **Profil.** Přezdívka, volitelně skutečné jméno. Veřejně je vidět přezdívka a stupeň.
3. **Stupně:** anonymní, návštěvník, bydlí v Berouně, občan. Stupeň je potvrzení podepsané ověřovací službou instance. Server podle něj povoluje typy záznamů.
4. **Ověření naoko.** Tři cesty, každá jako věrohodný průchod obrazovkami:
   - banka nebo státní identita (výběr, přesměrování, návrat),
   - úřad (kód k ukázání na přepážce, potvrzení úředníkem z jeho pracoviště),
   - rodič (dítě ukáže kód, rodič ho ze svého účtu potvrdí).
   Na konci si v demu člověk sám vybere, jaký stupeň mu „vyšel“.
5. **Dítě.** Účet s vazbou na rodiče. Rodič vidí a nastavuje, co dítě smí: recept feedu, schvalování kámošů a reakcí na nabídky.
6. **Kámoši přes QR.** Jeden ukáže kód, druhý ho naskenuje kamerou. Kód je podepsaný a platí krátce. Podvržený nebo prošlý kód aplikace odmítne a řekne proč. Pro předvedení na jednom zařízení i možnost „simulovat sken“.
7. **Druhé zařízení.** Připojení dalšího zařízení ke stejné identitě přes QR.
8. **Ztráta mobilu.** Zamknutí klíče, obnova přes banku, úřad, rodiče nebo tři kámoše se zkrácenou čekací lhůtou, kterou jde v demu přeskočit. Záznam o revokaci „neplatí od okamžiku T“.
9. **Instituce.** Vytvoření instituce klíčem instance, seznam členů s rolemi, přidání a odebrání člena.
10. **Přepínač rolí.** Připravené postavy: teenager, rodič, senior, turista, úřednice, trenér, podnikatel. Jedno klepnutí přepne identitu se vším, co k ní patří. Vlastní identita uživatele se tím neztratí.
11. **Federace.** Občan Berouna je v instanci Králův Dvůr návštěvníkem a obráceně, na základě záznamu o uznání.
12. **Zánik anonymní identity** po nastavitelné době bez použití.

## Mimo rozsah

- Skutečné napojení na banku nebo stát.
- Co jednotlivé stupně smějí v konkrétních službách: to si hlídá každá služba podle tabulky v docs/02-identita.md.

## Skutečné a naoko

| Skutečné | Naoko |
|---|---|
| klíč zařízení a podpis záznamů | ověření bankou, státem a úřadem |
| podepsané kódy pro kámoše a jejich odmítnutí | otisk proti duplicitám a rok narození |
| oprávnění podle stupně | čekací lhůta obnovy |
| revokace klíče | zaslepené porovnání mezi městy |

## Hotovo, když

- Nový návštěvník dema je do deseti vteřin uvnitř jako anonymní identita nebo jako zvolená postava.
- Jdou projít všechny tři cesty ověření a dětský účet s rodičem.
- Dva telefony se přidají jako kámoši naskenováním kódu. Podvržený kód neprojde.
- Po revokaci klíče server jeho nové záznamy odmítne a staré dál ukazuje.
- Odebraný člen instituce ztratí přístup k tomu, co instituci patří.
- Rentgen u každého kroku říká, co by se dělo v ostrém provozu.

## Jak ověřit

- Playwright: první otevření, přepnutí postavy, ověření všemi cestami, kámoši ve dvou oknech, revokace.
- Ručně: sken QR mezi iPhonem a Androidem.

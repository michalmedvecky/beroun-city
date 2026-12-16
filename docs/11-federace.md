# Federace

Stav: domluveno.

Každé město je samostatná instance s vlastním klíčem. Když jich bude víc, můžou spolupracovat, aniž by vzniklo jakékoli centrum.

## Uznání místo centra

- Město A podepíše svým klíčem záznam **„uznávám instanci B“** s vyjmenovaným rozsahem a dobou platnosti. Je to stejný mechanismus jako pověření provozovatele.
- Uznání je dvoustranné a dobrovolné. Kdykoli ho jde odvolat.
- **Jedno město může mít uznání od mnoha jiných.** Čím víc jich má, tím je důvěryhodnější. Kdo koho uznává, je veřejné.
- Žádná ústřední autorita neexistuje. Každé město samo rozhoduje, komu věří.
- Pro pohodlí může vzniknout **svazek**: společný seznam členů, který spolupodepisují. Nový člen potřebuje souhlas dohodnutého počtu stávajících.

## Co si města sdílejí

### Ověření identity

- Ověřený občan jednoho města je v druhém rovnou **návštěvník**, bez dalšího ověřování.
- **Cizí občan je u mě vždy nejvýš návštěvník, nikdy můj občan.**
- Při stěhování si člověk nechá identitu, kámoše i odznaky. Nový úřad mu jen potvrdí bydliště.
- **Jeden člověk má v celé federaci jednu identitu.** Města to hlídají zaslepeným porovnáním otisků ve chvíli ověření. Společná databáze lidí nevzniká.
- Obnovu po ztrátě mobilu jde udělat na kterémkoli úřadě, který moje město uznává.

### Svědectví a zálohy

- Města jsou si navzájem svědky: spolupodepisují seznamy záznamů.
- Drží si navzájem studené kopie.
- Žádné město tak nepřepíše historii, aniž by si toho sousedé všimli.

### Obsah přes hranice

- Nabídky, spolujízda a akce se řadí podle vzdálenosti, ne podle katastru.
- Průvodce okresem je společný. Každá obec spravuje svoje místa.
- Kalendář regionu se skládá z kalendářů členů.

### Provoz

- Jeden provozovatel může obsluhovat víc instancí, každou s vlastním klíčem.
- Malá obec, která by provoz sama nezvládla, tak dostane plnohodnotnou instanci. Klíč drží její vedení.
- Sdílet jde i moderátora, konektory a asistenta.

### Regionální rozhodování

Hlasování, ve kterém smí hlasovat občan kterékoli členské obce. Vyhlašují ho členové společně.

## Co zůstává místní

- Vlastní hlasování a kdo v nich smí hlasovat.
- Vlastní pravidla moderace a rozhodnutí, čí štítky instance uznává.
- Vlastní klíč, provozovatel a úložiště.
- Stažení nelegálního obsahu z vlastních úložišť. Ostatním se předává jako signál.

## Rizika a pojistky

| Riziko | Pojistka |
|---|---|
| Město ověřuje ledabyle a znečistí důvěru ostatním | cizí občan je jinde jen návštěvník, veřejné statistiky ověřování, odvolání uznání |
| Plíživý centrální registr lidí | porovnávají se jen zaslepené otisky, jen při ověření, jen mezi dvěma městy |
| Spor o změny společných pravidel | specifikace v tomto repozitáři s verzemi a testy slučitelnosti |
| Odchod města z federace | data i identity lidí zůstávají, zaniká jen uznání |

## V demu

Demo ukáže druhou, malou instanci **Králův Dvůr**. Je ukázková a neoficiální stejně jako berounská. Radní uvidí:

- občan Berouna je v Králově Dvoře hned návštěvníkem,
- nabídky ze sousedství se míchají podle vzdálenosti,
- obě instance se navzájem uznávají a jsou si svědky.

## Otevřené

- Přesný způsob zaslepeného porovnání otisků.
- Jak se v klientovi zobrazí důvěryhodnost instance podle počtu uznání.
- Pravidla svazku: kolik členů musí schválit nového.

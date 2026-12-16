# 06 Sousedé

## Cíl

Aby si sousedé mohli půjčit vrtačku, přívěs, parkovací místo nebo nabíječku. Platforma jen ručí za to, že vědí, s kým mluví.

## Přečti si

- [docs/06-sluzby.md](../docs/06-sluzby.md) oddíly Sousedé a Podniky, [docs/07-scenare.md](../docs/07-scenare.md) scénář 3, [docs/05-soukromi.md](../docs/05-soukromi.md) oddíl Poloha

## Rozsah

1. **Nabídka a poptávka** jako jeden typ: půjčím, daruju, prodám, hledám, spolujízda, parkování, nabíjení. Co, fotky, podmínky volným textem, kdy, expirace 30 dní s prodloužením.
2. **Poloha.** Veřejně jen čtverec zhruba 300 na 300 metrů. Vzdálenost počítá klient ze své polohy, kterou neposílá. Přesné místo sdílí autor: všem, kámošům, nebo až po domluvě. Výchozí volba podle typu.
3. **Seznam a mapa** nabídek řazené podle vzdálenosti, přes obě instance. Filtry podle typu.
4. **Odběr** „dej vědět, když někdo poblíž nabídne…“, vyhodnocovaný v klientovi.
5. **Napsat.** Otevře konverzaci navázanou na nabídku (rozhraní zpráv dodá balík 07). Oba vidí stupeň ověření druhého, jak dlouho je na platformě a počet výměn.
6. **QR platba.** Majitel může do konverzace vložit kód pro platbu na svůj účet. Platforma na peníze nesahá.
7. **Výměna.** Oba potvrdí „proběhlo“. Roste počítadlo výměn, jde poslat „díky“. Žádné hvězdičky ani recenze. Tlačítko „nahlásit“ pro moderátory.
8. **Parkování mezi lidmi.** Nabídka s časovými okny. Majitel si nechá vygenerovat podepsaný kód k vytištění. Sken kódu otevře jeho nabídku. Podvržený kód aplikace odmítne.
9. **Nabíjení, kamarádské.** Nabídka viditelná kámošům.
10. **Nabíjení, sdílená nabíječka.** Pravidla majitele (kdy, kdo, cena), rezervace potvrzená podle pravidel, podepsaná povolenka, sken kódu na nabíječce, průběh nabíjení, ohlášení spotřeby, QR platba, blokace dalších rezervací do potvrzení platby. Nabíječku v demu hraje **virtuální nabíječka**: samostatná obrazovka, která povolenku opravdu ověří a „pustí proud“.
11. **Pravidla.** Bazar jen pro lidi. Děti do 15 let reagují jen se schválením rodiče. Návštěvník smí reagovat na parkování a nabíjení.
12. **Podniky.** Vlastní záložka s nabídkami na kartu. Karta v mobilu s kódem k ukázání.

## Mimo rozsah

- Skutečné platby a skutečný hardware.
- Obsah zpráv a jejich šifrování (balík 07).

## Skutečné a naoko

| Skutečné | Naoko |
|---|---|
| nabídky, výměny, povolenky jako podepsané záznamy | platby |
| výpočet vzdálenosti v klientovi | nabíječka (virtuální) |
| ověření podepsaných kódů a povolenek | šifrování přesné polohy pro kámoše |
| pravidla podle stupně a věku | slevy podniků |

## Hotovo, když

- Nabídka vytvořená v Králově Dvoře se v Berouně zařadí podle vzdálenosti a je u ní vidět instance.
- Server nikdy nedostane přesnou polohu čtenáře.
- Celý průchod sdílenou nabíječkou jde předvést na dvou telefonech a jedné obrazovce nabíječky.
- Podvržený kód na stání nebo povolenka mimo svůj čas neprojdou a rozhraní řekne proč.
- Účet podniku nemůže vložit nabídku do sousedského bazaru.

## Jak ověřit

- Playwright: vytvoření nabídky, řazení podle vzdálenosti s podvrženou polohou, výměna ve dvou oknech, průchod nabíječkou, podvržený kód.
- Test, že požadavky na server neobsahují přesnou polohu.

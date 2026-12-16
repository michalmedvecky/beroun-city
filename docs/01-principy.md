# Principy

Stav: domluveno, pokud není uvedeno jinak.

## 1. Všechno je podepsaný záznam

Příspěvek, nabídka, odznak i hlášení závady je malý neměnný záznam podepsaný klíčem zařízení autora a uložený pod svým otiskem. Klient nevěří hostingu, věří podpisu. Podrobně v [Záznamy a jádro](03-zaznamy-a-jadro.md).

## 2. Město vlastní klíč, ne servery

Město drží kořenový klíč. Tím podepisuje provozovateli pověření na 90 dní a může ho kdykoli odvolat. Provozovatel se dá vyměnit, data zůstávají. Podrobně v [Důvěra a správa](04-duvera-a-sprava.md).

## 3. Úložiště a výpočet jsou zaměnitelné

- Úložiště je cokoli, co umí uložit, vrátit a vypsat soubor.
- Zapisuje se aspoň do dvou ze tří úložišť.
- Čtení nepotřebuje běžící server. Seznamy a indexy jsou obyčejné soubory.
- Výpočet jsou krátké pronajaté úlohy.

## 4. Nic není soukromé kromě zpráv

Veřejné je všechno, co není výslovně vyjmenováno jako výjimka. Výjimky a jejich důvody jsou v [Soukromí](05-soukromi.md).

## 5. Všechno má expiraci

Akce den po konání, nabídky za 30 dní, ostatní nejdéle rok. Po expiraci se záznam přestane zobrazovat a po další nastavitelné lhůtě (výchozí měsíc) se smaže ze všech úložišť platformy. Záznamy města se archivují.

## 6. Nemažeme, označujeme

Příspěvky se nemažou. AI moderátor k nim vydává veřejné štítky a o zobrazení rozhoduje aplikace čtenáře. Jediná výjimka je skutečně nelegální obsah, který se stahuje podepsaným a veřejně zdůvodněným záznamem.

## 7. O tom, co vidím, rozhoduji já

Feed se skládá v telefonu podle veřejného receptu: které zdroje a v jakém pořadí. Žádný server nevybírá, co kdo uvidí. Dítěti recept podepisuje rodič.

## 8. Mezi lidmi jen zprostředkujeme

U sousedských nabídek, parkování a nabíjení platforma ručí jen za to, že lidé vědí, s kým mluví. Cena, platba i spory jsou mezi nimi.

## 9. Ověření je dobrovolné

Identita vzniká anonymně, jen z klíče zařízení. Vyplnění údajů a ověření je volba, která odemyká další možnosti. Podrobně v [Identita](02-identita.md).

## 10. Otevřenost bez výjimek

- Zdrojový kód úplně všeho je veřejný.
- Město je instance s vlastním klíčem a konfigurací. Nic berounského není v kódu natvrdo.
- Identifikátory jsou od začátku globální. Města se navzájem uznávají bez jakéhokoli centra, viz [Federace](11-federace.md).
- Žádný vlastní protokol. Stavíme na existujících otevřených standardech, viz [Technologie](09-technologie.md).

## 11. Poctivost k uživateli

- Kde něco technika neumí zaručit, říkáme to. Příklad: kopii, kterou si mezitím udělal někdo cizí, smazat neumíme.
- Co je v demu jen naoko, je tak označené.

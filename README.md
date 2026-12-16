# beroun.city

Otevřený návrh městské infrastruktury nového typu. Jedna „věc“ místo úředního webu a deseti samostatných aplikací: pro soudržnost obyvatel, jednodušší každodenní život, turismus a lidštější komunikaci s úřadem. Pracovní název aplikace je **Brána**, asistent se jmenuje **Medvěd**.

Návrh vzniká pro Beroun, ale je psaný tak, aby si ho mohlo spustit jakékoli město jako vlastní instanci.

> **Stav: návrh v diskusi.** Není to oficiální projekt města Beroun. Kód zatím neexistuje, tento repozitář obsahuje sepsaný návrh a podklady. Právní stránka je zatím záměrně stranou, zajímá nás, co je technicky a lidsky možné.

## Proč

- Úřední web a hromada externích aplikací lidem život nezjednodušují.
- Místní komunita dnes žije ve facebookových skupinách, kde město nemá hlas a lidé nemají ověřenou identitu.
- Mladí se na město dívají jinak než úřad. Chceme se na něj podívat jejich očima.

## Šest pilířů

1. **Backend pod městem, nezávislý na hostingu.** Město drží kryptografický klíč, kterým provozovateli propůjčuje právo službu řídit na dobu určitou, a může mu ho kdykoli odebrat.
2. **Úložiště kdekoli.** S3, obyčejné HTTP, Storj. Výpočet se pronajímá jen na potřebnou dobu. Výpadek znamená zpoždění, ne ztrátu.
3. **Datové zdroje napojené agenty.** Městská data, stát, sociální sítě, občané.
4. **Mnoho rozhraní nad stejnými daty.** Web, mobil, hlas, displeje ve výkladech, napojení cizích AI asistentů.
5. **Nic není soukromé kromě zpráv.** Zprávy jsou šifrované mezi koncovými zařízeními.
6. **Všechno otevřené.** Kód, pravidla moderace, recepty feedů i zadání pro agenty jsou v tomto repozitáři. Tajné jsou jen klíče.

## Co tu najdete

| Dokument | O čem je |
|---|---|
| [Vize](docs/00-vize.md) | komu a k čemu to má sloužit, jak má být „zdravě návyková“ |
| [Principy](docs/01-principy.md) | pilíře a pravidla, která z nich plynou |
| [Identita](docs/02-identita.md) | anonymní identita, stupně ověření, děti, instituce, ztráta mobilu |
| [Záznamy a jádro](docs/03-zaznamy-a-jadro.md) | cesta jednoho záznamu, expirace, úložiště, výpočet |
| [Důvěra a správa](docs/04-duvera-a-sprava.md) | klíč města, pověření provozovatele, svědci |
| [Soukromí](docs/05-soukromi.md) | co je veřejné, co šifrované a co neveřejné |
| [Služby](docs/06-sluzby.md) | katalog všeho, co má platforma umět |
| [Scénáře](docs/07-scenare.md) | šest scénářů krok za krokem |
| [Demo](docs/08-demo.md) | uzavřené demo pro radu města |
| [Technologie](docs/09-technologie.md) | zvolené otevřené standardy a kde návrhu nestačí |
| [Otevřené otázky](docs/10-otevrene-otazky.md) | co ještě není rozhodnuto |
| [Federace](docs/11-federace.md) | jak spolupracují města mezi sebou, bez centra |
| [Slovníček](docs/slovnicek.md) | české pojmy a jejich anglické protějšky pro kód |
| [Průzkumy](docs/pruzkum/) | rešerše technologií a veřejných dat o Berounsku |
| [Mapa](docs/mapa/index.html) | celý návrh na jedné stránce (HTML, otevřete v prohlížeči) |
| [Zadání](zadani/) | rozdělení dema na 15 balíků práce pro agenty, společná pravidla jsou v [AGENTS.md](AGENTS.md) |
| [Prototyp](prototypy/) | klikací prototyp aplikace jako vizuální předloha |

## Jak číst stav

V dokumentech rozlišujeme tři stavy:

- **Domluveno:** prošlo diskusí a platí.
- **Návrh:** doporučení, které ještě nikdo nepotvrdil nebo které čeká na prototyp.
- **Otevřené:** víme, že to musíme rozhodnout, a ještě jsme to neudělali.

Průzkumy mají vlastní značky u každého tvrzení (ověřeno ze zdroje, nebo ne). Co ověřené není, je tak označené.

## Jazyk

Dokumentace je česky. Názvy v kódu a popisy změn budou anglicky, aby se řešení dalo snadno použít i jinde. Převod pojmů drží [slovníček](docs/slovnicek.md).

## Licence

Kód: [GNU AGPL verze 3 nebo novější](LICENSE). Dokumentace a texty v tomto repozitáři: Creative Commons BY-SA 4.0.

Záměr je, aby každý, kdo řešení použije, od začátku jednal otevřeně. Licence sama vynutí jen zveřejnění upraveného kódu. Otevřené jednání má vynutit technika: povinné veřejné seznamy záznamů a nezávislí svědci, viz [Důvěra a správa](docs/04-duvera-a-sprava.md).

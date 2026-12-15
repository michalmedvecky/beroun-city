# Záznamy a jádro

Stav: domluveno jako cílový návrh. Jak přesně ho postavit nad zvolenými standardy, rozhodne prototyp, viz [Technologie](09-technologie.md).

## Cesta jednoho záznamu

1. **Telefon podepíše.** Složí záznam (autor, obsah, odkazy na média, kam patří, kdy expiruje) a podepíše ho klíčem zařízení. Fotky a video zmenší už v telefonu a uloží zvlášť pod jejich otiskem.
2. **Schránka v úložišti.** Zápis nepotřebuje běžící server.
3. **Krátká úloha.** Ověří podpis, platnost identity a limity, například počet příspěvků za den.
4. **Podepsaný seznam.** Zhruba každou minutu vyjde nový seznam otisků přijatých záznamů. Spolupodepisují ho nezávislí svědci.
5. **Indexy jako soubory.** Vyhledávání, řazení a feedy jsou soubory, které jdou kdykoli znovu postavit ze záznamů.
6. **Telefon skládá.** Feed podle veřejného receptu, vzdálenost k nabídkám, odběry.

## Dvě pravidla, na kterých to stojí

- **Záznamy stojí samostatně.** Nejsou spojené do řetězu, který by smazáním praskl. Pohromadě je drží podepsaný seznam.
- **Čas určuje seznam.** Záznam platí od chvíle, kdy se objevil v seznamu. Proto nejde podepsat zprávu se zpětným datem, například ukradeným klíčem po jeho revokaci.

## Expirace a mazání

1. Autor určí expiraci, výchozí hodnota závisí na typu záznamu.
2. Po expiraci se záznam přestane zobrazovat. Autor ji může vyvolat kdykoli, to je „smazat vlastní příspěvek“.
3. Po další lhůtě, výchozí měsíc, úklidová úloha smaže záznam i média ze všech úložišť platformy.
4. V seznamu zůstane jen otisk. Dá se dokázat, že tam něco bylo, ne co.

Poctivé omezení: zaručit to umíme jen na vlastních úložištích a zrcadlech. Kopii, kterou si mezitím udělal někdo cizí, smazat neumíme.

Záznamy města se archivují a nemažou.

## Moderace

- AI moderátor je agent s vlastním klíčem. Záznam nemění, vydá k němu podepsaný štítek: urážka, výhrůžka, nahota, spam.
- Co se štítkem udělat, rozhoduje aplikace čtenáře. Výchozí je schovat za upozornění.
- Štítky, pravidla i verze modelu jsou veřejné.
- Autor se může odvolat. Člověk s rolí moderátora vydá štítek, který ten od AI přebije.
- Nelegální obsah se stahuje záznamem podepsaným rolí města, s veřejným důvodem.

## Úložiště

- Libovolné: S3, obyčejné HTTP, Storj.
- Zápis vždy aspoň do dvou ze tří. Čte se z kteréhokoli, pravost ukáže otisk a podpis.
- Až se vypadlé úložiště vrátí, jednorázová úloha doplní, co mu chybí.
- **Studená kopie města** leží tam, kde provozovatel nemá právo mazat.

## Výpočet

- Žádný trvale běžící server. Krátké úlohy pronajaté na dobu běhu.
- Když výpočet vypadne, čtení funguje dál a zápisy čekají ve schránce.
- Telefon drží svůj výřez dat a frontu podepsaných záznamů k odeslání. Funguje i offline.

## Agenti

Každý agent má vlastní klíč a smí zapisovat jen do svého prostoru. Město mu může klíč odvolat.

| Agent | Co dělá |
|---|---|
| Moderátor | vydává štítky |
| Konektory | přinášejí městská data, data státu a se svolením uživatele i jeho příspěvky z jiných sítí, vždy s uvedením původu |
| Medvěd | odpovídá z veřejných dat a uvádí zdroj, do soukromé konverzace jen na pozvání |
| Úklid | maže po expiraci |

## Jeden typ pro nabídky

Vrtačka, přívěs, parkovací místo, nabíječka i spolujízda jsou stejný typ záznamu: co, zhruba kde, kdy, za jakých podmínek. Viz [Služby](06-sluzby.md).

## Co víme z průzkumu

- Transparentní seznamy jako statické soubory existují jako hotový standard a počítají se spouštěním jednorázovou úlohou.
- Do seznamu patří jen otisky. Mazání uprostřed neměnného seznamu žádný standard neumí.
- Provoz úložiště pro město velikosti Berouna vychází řádově na desítky eur měsíčně.
- Některé plánovače úloh neumí minutový interval.

Podrobnosti a zdroje: [průzkum protokolu a jádra](pruzkum/technologie-protokol-a-jadro.md).

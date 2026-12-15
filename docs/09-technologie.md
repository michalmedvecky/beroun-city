# Technologie

Stav: doporučení z průzkumu. Co je rozhodnuto, je označeno.

**Rozhodnuto: žádný vlastní protokol.** Všechno stavíme na existujících otevřených standardech. Kde standardy něco neumějí, doplňujeme je dalším standardem nebo rozšířením, ne vlastním protokolem.

Podrobnosti, verze a zdroje jsou v průzkumech: [identita a klíče](pruzkum/technologie-identita-a-klice.md), [protokol a jádro](pruzkum/technologie-protokol-a-jadro.md), [služby a licence](pruzkum/technologie-sluzby-a-licence.md). Průzkumy u každého tvrzení značí, zda je ověřené ze zdroje.

## Přehled

| Oblast | Pro demo | Pro ostrý provoz |
|---|---|---|
| Veřejné podepsané záznamy | AT Protocol s vlastními lexikony | rozhodne prototyp, záloha Nostr |
| Soukromé zprávy a instituce | MLS (RFC 9420) | MLS s postkvantovou sadou, až bude standardem |
| Klíč v zařízení | nevyvezitelný klíč ve WebCrypto | totéž, s hladkou obnovou identity |
| Potvrzení o ověření | potvrzení podepsané městem | SD-JWT VC |
| Ověření totožnosti | naoko | Identita občana a Bank iD, napojuje město |
| Klíč města | prosté podpisy m z n | TUF, tokeny YubiKey |
| Seznamy a svědci | statický seznam bez svědků | transparentní log ve formátu tlog-tiles, svědci podle C2SP |
| Úložiště | jedno S3 kompatibilní | dvě ze tří, studená kopie se zámkem proti mazání |
| Výpočet | plánovaná úloha v kontejneru | kontejner u libovolného poskytovatele |
| Hlasování | průběh naoko, vysvětlený rentgenem | Belenios, pro ankety slepé podpisy |
| Moderace | moderation API jako první vrstva | plus otevřený model jako druhá vrstva |
| Nabíjení | ukázka toku | wallbox s OCPP |
| Klient | web jako PWA | totéž |
| Napojení AI asistentů | MCP server | totéž |
| Licence | AGPL verze 3 nebo novější, dokumentace CC BY-SA 4.0 | totéž |

## Kde standardy návrhu nestačí

Tohle jsou místa, kde zvolené standardy neumějí to, co návrh chce. U každého je, jak se s tím vyrovnáme.

1. **Mazání proti neměnnému seznamu.** Transparentní log neumí mazat uprostřed. Řešení: do seznamu jen otisky, obsah leží vedle a maže se.
2. **Podpis klíčem zařízení.** AT Protocol podepisuje klíčem účtu. Řešení: podpis zařízení jako pole v záznamu.
3. **Libovolné úložiště dvě ze tří.** Hotový server AT Protocolu drží stav účtů ve vlastní databázi a do objektového úložiště dává jen média. Řešení: demo na hotovém serveru, pro ostrý provoz prototyp čtení ze statických souborů.
4. **Neveřejná data v AT Protocolu nešifrují.** Jen řídí přístup. Řešení: zprávy a příspěvky dětí přes MLS.
5. **Šifrované příspěvky dětí nečte AI moderátor.** Řešení: rodičovský dohled.
6. **Expirace s fyzickým smazáním** nezaručuje žádný protokol. Řešení: vynucuje ji úklidová úloha na úložištích platformy.
7. **Delegace město, provozovatel** není v protokolech pro záznamy. Řešení: vrstva podle TUF nad nimi.
8. **Prahová kryptografie na tokenech** není. Řešení: prosté podpisy m z n.
9. **MLS potřebuje někoho, kdo seřadí změny skupiny.** Řešení: tu roli převezme minutová úloha.
10. **Passkeys nepodepíšou libovolná data.** Řešení: klíč ve WebCrypto.
11. **„Bydlí bez trvalého pobytu“** nejde strojově doložit. Řešení: potvrzuje úřad.
12. **Licence nevynutí transparentní provoz.** Řešení: technická pravidla, ochranná známka, veřejná pravidla instance.

## Co ještě víme

- Evropská digitální peněženka bude v Česku podle státu až koncem 2027.
- Na iPhonu chodí upozornění jen aplikaci přidané na plochu a Safari maže data stránky po sedmi dnech bez použití.
- Hotový hlasovací modul v Decidimu nemá kryptografickou vrstvu.
- Levná chytrá zásuvka na nabíjení auta podle výrobce nestačí.
- Moderation API od OpenAI je zdarma, kvalita pro češtinu ale není doložená a musí se změřit.
- Provoz úložiště vychází na desítky eur měsíčně.

## Veřejná data

Co je o Berouně a okrese volně dostupné, je v [průzkumu veřejných dat](pruzkum/verejna-data.md). Nejdůležitější:

- Jízdní řády a polohy spojů pražské integrované dopravy.
- Smlouvy, zakázky a dotace města přes Hlídač státu, s povinností uvádět zdroj u každého údaje.
- Adresy z katastru pro „Moje ulice“.
- OpenStreetMap, Wikipedie a volné fotografie pro průvodce okresem.
- Aktuality města přes RSS.

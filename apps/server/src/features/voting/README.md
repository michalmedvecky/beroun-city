# Rozhodování na serveru

Balík 09. Připojeno na `/api/voting` (registr `apps/server/src/features/registry.ts`). Hlas se odesílá normálním `POST /api/records`, ostatní jsou čtení a vydání lístku.

## Jak to funguje

1. **Lístek.** Klient vytvoří náhodnou zprávu, zaslepí ji veřejným klíčem vydavatele a pošle `POST /api/voting/polls/:hash/ballot` (s `Authorization: Signed`). Server ověří stupeň (nejméně „bydlí v obci“, ať vyhlášení říká cokoli), obec, věk z neveřejného potvrzení a že identita lístek ještě nemá, zapíše veřejný záznam `ballotIssuance` (agent `issuer`) a podepíše zaslepenou zprávu (RSABSSA-SHA384-PSS-Deterministic, RFC 9474, knihovna `@cloudflare/blindrsa-ts`). Klíč je zvlášť pro hlasování a pro obec voliče (`voting_keys`), aby šel regionální výsledek rozdělit po městech.
2. **Hlas.** Záznam `vote` podepisuje jednorázový klíč. Kontrola při příjmu (`hooks.ts`): hlasování běží, volby sedí s režimem, razítko lístku platí, lístek nebyl použitý (`voting_spent`). Záznamy z nástrojů serveru (seed, `internal`) se nekontrolují a smí mít zástupný lístek `demo-lístek-…`.
3. **Výsledky.** `resultsGate` v `model.ts`: od prahu hlasů, u otázky týdne hned, jinak po `resultsAt` (nebo uzávěrce). Do té doby neodpoví server rozdělením ani hlasy: čtecí filtr (`RecordService.addReadFilter`) schová záznamy `vote` ze seznamu, ze čtení jednoho záznamu i z živých změn.
4. **Dluhy.** `debtState`: závazek chybí a termín prošel (`respondBy` u hlasování, lhůta od dosažení prahu podpisů u návrhu). Nic se neukládá, všechno se počítá z hodin `records.now()`, takže se dá v testu posunout.

## Rozhraní

| Cesta | Co |
|---|---|
| `GET /config` | prahy a lhůta, které platí |
| `GET /polls?instance=` | hlasování obce nebo otevřená obci, s počtem účastníků a (od prahu) výsledkem |
| `GET /weekly?instance=` | aktuální otázka týdne |
| `GET /polls/:hash` | detail; s přihlášením i `eligibilityForMe` |
| `GET /polls/:hash/issuer?instance=` | veřejný klíč vydavatele |
| `POST /polls/:hash/ballot` | zaslepený lístek, vrátí zaslepený podpis |
| `GET /polls/:hash/votes` | seznam hlasů a výsledek, pod prahem jen `visible: false` |
| `GET /polls/:hash/receipt/:voteHash` | je můj hlas zapsaný (bez volby) |
| `GET /proposals`, `/proposals/:hash` | návrhy s počtem podpisů, lhůtou a dluhem |
| `GET /debts?instance=` | instituce, dluhy a splněné závazky |

## Nastavení

`VOTING_RESULTS_THRESHOLD` (20), `PROPOSAL_SIGNATURE_THRESHOLD` (200), `PROPOSAL_RESPONSE_SECONDS` (30 dní). Popis v [.env.example](../../../../../.env.example).

## Co server v demu vidí

Vydavatel lístků a příjemce hlasů je tentýž server. Zaslepený podpis zajistí, že z **obsahu** lístku nepozná, komu ho dal. Adresu, čas a spojení obou požadavků ale vidí a při troše snahy by hlas spároval s identitou. V ostrém provozu by lístky razítkovali dva nezávislí vydavatelé a hlas by šel přes prostředníka, který skryje adresu, po náhodné době. To v demu není. Rentgen to říká.

## Testy

`pnpm --filter @beroun/server test` (`voting.test.ts`): lístek a hlas, druhý lístek (i z druhého zařízení), anonym a návštěvník, věk, použitý a podvržený lístek, doba hlasování, pod prahem žádné rozdělení nikde, práh z prostředí, hlasy ze seedu, regionální po městech, dluhy s posunutými hodinami, návrhy.

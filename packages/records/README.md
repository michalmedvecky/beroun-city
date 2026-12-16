# Záznamy (`@beroun/records`)

Smlouva celé platformy. Všechno, co uživatel nebo město vytvoří, je **záznam**: malý neměnný objekt podepsaný klíčem. Tady je jeho tvar, schémata všech typů, podpis a ověření, otisk a klient pro server. Stejný kód běží v prohlížeči i na serveru.

- Přehled všech typů s příklady: [TYPES.md](TYPES.md) (generovaný).
- Schémata mění jen balík 02. Když ti něco chybí, napiš to do `zadani/poznamky/` a domluv to v pull requestu.

## Rychle

**V klientovi (React):**

```tsx
import { RecordTypes } from '@beroun/records';
import { useLiveRecords, useRecords } from '../../records/useRecords';

const { create, instance } = useRecords();
await create('post', { text: 'Ahoj' });                 // podepíše, odešle, předá rentgenu
const { items } = useLiveRecords({ type: RecordTypes.post.type, instance }); // čte a sleduje živě
```

`create` vezme instanci z přepínače, doplní výchozí expiraci a viditelnost podle typu a po přijetí záznam předá rentgenu obrazovky. Chyba serveru přijde jako `RecordsApiError` s českou zprávou (`error.message`), kódem (`error.code`) a seznamem problémů (`error.issues`). Vzor je ukázková funkce `apps/web/src/features/example`.

Mimo React: `recordsClient` z `apps/web/src/records/client.ts` (instance `RecordsClient` z `@beroun/records/client`): `create`, `submit`, `query`, `get`, `subscribe`, `uploadFile`, `fileUrl`, `instances`, `identityInfo`.

**Na serveru (funkce balíku):** přidej jeden záznam do `apps/server/src/features/registry.ts`:

```ts
{ id: 'votes', path: 'votes', routes: (ctx) => votesRoutes(ctx) }
```

`ctx.records` je `RecordService`:

- `ctx.records.signAs({ instance: 'beroun' }, 'credential', body, { instance: 'beroun' })` podepíše záznam klíčem instance nebo agenta (`{ agent: 'moderator' }`) a přijme ho,
- `ctx.records.addIngestHook(RecordTypes.vote.type, ({ record }) => { … })` přidá vlastní kontrolu typu; odmítnutí je `throw new RecordError('forbidden', 'Česká zpráva.', [], 403)`,
- `ctx.records.addReadFilter(RecordTypes.vote.type, (items) => items)` schová záznamy typu ze čtení (seznam, jeden záznam i živé změny), dokud je pravidlo funkce nepustí; hook dostane i `internal` (záznam z nástrojů serveru),
- `ctx.records.query(...)`, `get(hash, viewer)`, `effectiveTier(identity, instance)`, `memberRole(institution, identity)`, `onRecord(listener)`.

**V testech:** `apps/server/src/records/testing.ts` má `testService()` s posunutelnými hodinami, `testPerson()`, `grantTier()` a `testInstitution()`.

## Obálka záznamu

```json
{
  "$type": "city.beroun.feed.post",
  "instance": "beroun",
  "author": "did:demo:7c1e0f4b9a2d4e6f8a0b1c2d3e4f5a6b",
  "deviceKey": "did:key:z6Mk…",
  "actingFor": "did:demo:org:…",
  "createdAt": "2026-12-16T10:00:00.000Z",
  "expiresAt": "2027-03-16T10:00:00.000Z",
  "visibility": "public",
  "audience": ["did:demo:…"],
  "body": { "text": "Ahoj" },
  "sig": "…86 znaků base64url…"
}
```

| Pole | Co to je |
|---|---|
| `$type` | typ ve tvaru obrácené domény, viz [TYPES.md](TYPES.md) |
| `instance` | instance, které záznam patří: `beroun`, `kralovy-dvur` |
| `author` | identita autora; u záznamů instance `did:demo:instance:<id>`, u agentů `did:demo:agent:<role>` |
| `deviceKey` | veřejný klíč, který podepsal (`did:key`, Ed25519) |
| `actingFor` | volitelné: instituce, za kterou člen píše |
| `createdAt` | kdy záznam vznikl v zařízení; jen tvrzení zařízení, platnost určuje seznam |
| `expiresAt` | od kdy se nezobrazuje; `null` jen u trvalých typů a u archivovaných záznamů města |
| `visibility` | `public` (veřejné), `encrypted` (šifrované mezi zařízeními), `private` (neveřejné) |
| `audience` | volitelné, jen u neveřejných: kdo smí číst kromě autora (identity nebo instituce) |
| `body` | tělo podle schématu typu |
| `sig` | podpis Ed25519 kanonické podoby všeho ostatního |

**Kanonická podoba** je JSON se seřazenými klíči a bez mezer (RFC 8785 omezené na datové typy lexikonů). Desetinná čísla nejsou povolená, souřadnice jsou v mikrostupních (`toPoint`, `fromPoint`). **Otisk** je SHA-256 kanonické podoby celého podepsaného záznamu, hex. Je to adresa záznamu.

## Klíče a identity

- `generateDeviceKey()` vytvoří klíč Ed25519 ve WebCrypto, soukromou část nejde vytáhnout. `@beroun/records/client` ho ukládá do IndexedDB (`loadOrCreateDeviceKey`).
- Identita člověka je `did:demo:` + 32 znaků otisku jeho prvního klíče (`identityIdForKey`). Vznikne prvním záznamem typu `identity`. Další klíče připojí `deviceKey`, zamkne je `keyRevocation` (platí od chvíle přijetí, starší záznamy zůstávají).
- Instituce je `did:demo:org:` + začátek otisku jejího zakládacího záznamu (`institutionIdForHash`). Zakládá ji instance, členy jmenuje instance nebo správce.
- Klíče instancí a agentů jsou na serveru, z proměnných prostředí.

## Kdo smí psát

Každý typ má seznam pravidel (`writers`), stačí splnit jedno:

| Pravidlo | Autor | Co server ověří |
|---|---|---|
| `person` | člověk sám za sebe | klíč patří k identitě a není zamčený; stupeň identity v instanci záznamu je aspoň `minTier` |
| `institution` | člen za instituci (`actingFor`) | totéž plus poslední členství v instituci má roli `admin` nebo `member` (nebo jen `admin`) |
| `instance` | instance | podepsal klíč instance |
| `agent` | agent (moderátor, konektor, Medvěd, vydavatel lístků) | podepsal klíč toho agenta a typ mu patří |
| `selfKey` | jednorázový klíč (`author === deviceKey`) | nic dalšího; pro hlasy bez vazby na člověka, oprávnění kontroluje balík 09 |

**Stupeň** v instanci je poslední potvrzení (`credential`) od té instance. Když instance uznává jinou instanci (`recognition` s rozsahem `identity`) a ta člověka ověřila aspoň na návštěvníka, je tu návštěvník, nikdy víc. Bez potvrzení je identita anonymní.

Stažení, krizové upozornění a štítek smí za instituci psát jen úřad (instituce druhu `office` nebo `department`) téže instance.

Limity: některé typy mají limit na autora (viz TYPES.md), navíc nejvýš `MAX_RECORDS_PER_HOUR` záznamů za hodinu na autora.

## Viditelnost a čtení

- Veřejné záznamy čte každý, kdo prošel přístupovým kódem dema.
- Neveřejné a šifrované záznamy server vydá jen autorovi, členům instituce v `actingFor` a těm v `audience` (identitám nebo členům uvedených institucí). Čtenář se prokáže hlavičkou `Authorization: Signed <kód>`: krátce platným kódem `session` podepsaným klíčem zařízení. Klient to dělá sám.
- Šifrování obsahu dělá klient (balík 07), server vidí jen to, co dostane.

## Expirace a úklid

- Výchozí expiraci a nejdelší dobu určuje typ. Záznamy instance a institucí, které jsou veřejné, se smí archivovat bez expirace (kromě příběhů a krizových upozornění).
- Po expiraci záznam zmizí ze čtení, `GET /api/records/:hash` vrátí 410 se stavem `expired`.
- Autor může expiraci vyvolat hned záznamem `retraction`.
- Po další lhůtě (`RECORD_PURGE_AFTER_SECONDS`, výchozí 30 dní) úklid smaže tělo i soubory. Zůstane otisk (stav `purged`) a v seznamu.
- Stažení (`takedown`) smaže tělo hned a ukazuje veřejný důvod.

## Seznam

Každou minutu server pro každou instanci s novými záznamy vydá podepsaný záznam `checkpoint` s otisky přijatých záznamů a odkazem na předchozí seznam. Uloží ho do databáze i jako soubor `data/checkpoints/<instance>/<číslo>.json`. U záznamu je pak `validFrom` a `checkpoint`: od té chvíle záznam platí.

## Poloha

Body jsou `{ lat, lon }` v mikrostupních. Veřejná nabídka nese jen hrubý čtverec asi 300 × 300 m (`toCoarseArea`), server jiný odmítne. Vzdálenost počítá telefon (`distanceMeters`). Čtení podle oblasti: `bbox`.

## Soubory

Fotky a videa se nahrají zvlášť (`uploadFile`) a v záznamu jsou jako `media`: `{ hash, mimeType, size, alt? }`. Server přijme záznam jen s nahranými soubory. Typy: JPEG, PNG, WebP, GIF, AVIF, HEIC, MP4, WebM, MOV. Velikost: `MAX_IMAGE_BYTES`, `MAX_VIDEO_BYTES`. Zmenšení v telefonu dělá funkce, která fotku nahrává.

## HTTP API

Vše pod `/api`, za přístupovým kódem dema.

| Metoda a cesta | Co dělá |
|---|---|
| `POST /api/records` | přijme podepsaný záznam; 201 nový, 200 už byl, jinak chyba |
| `GET /api/records` | dotaz: `type`, `instance` (čárkami), `author`, `actingFor`, `subject`, `since`, `until` (ISO), `bbox` (`minLon,minLat,maxLon,maxLat`), `limit` (≤ 200), `cursor`, `order` (`newest`/`oldest`); vrací `{ items, cursor }` |
| `GET /api/records/:hash` | jeden záznam; 410 s náhrobkem, když expiroval, byl smazán nebo stažen |
| `GET /api/records/stream` | živé změny (Server-Sent Events), událost `record`, filtr `type` a `instance`, pokračuje od `Last-Event-ID` |
| `POST /api/files` | nahraje soubor (tělo = soubor, `Content-Type`), potřebuje `Authorization: Signed` |
| `GET /api/files/:hash` | soubor, umí `Range` |
| `GET /api/instances` | instance s veřejnými klíči a uznáními, agenti s klíči a typy |
| `GET /api/identities/:id` | klíče identity, stupeň v každé instanci, členství |
| `GET /api/checkpoints` | poslední seznamy (`instance`) |
| `GET /api/checkpoints/:instance/:seq` | jeden seznam |
| `GET /api/lexicons` | všechna schémata jako lexikony AT Protocolu |

Každý záznam v odpovědi (`RecordItem`) nese `hash`, `record`, `instance`, `instanceName`, `receivedAt`, `validFrom`, `checkpoint`.

Chyby mají tvar `{ error, message, issues? }`. Kódy: `malformed`, `unknown_type`, `invalid_schema`, `invalid_signature`, `too_large`, `expired`, `unknown_instance`, `unknown_key`, `revoked_key`, `forbidden` (403), `rate_limited` (429), `duplicate`, `missing_file`.

## Podepsané kódy

Pro QR kódy (kámoši, parkování, odznak na místě) a přihlášení ke čtení: `createSignedCode(kind, data, signer, { ttlSeconds })` a `verifySignedCode(code, { kind, trustedKeys })`. Ověření řekne česky, proč kód neprošel: podvržený, prošlý, pro něco jiného, od neznámého klíče.

## Lexikony AT Protocolu

Schémata píšeme malým jazykem `s` (`s.object`, `s.string`, …), který zná jen datové typy lexikonů. `toLexicon(definice)` a `allLexicons()` z nich udělají dokumenty lexikonů. Test je ověří oficiálním validátorem `@atproto/lexicon`. Rozdíly: objekty jsou uzavřené (neznámé pole je chyba) a formát `hash` je v lexikonu obyčejný text.

## Skutečné a naoko

| Skutečné | Naoko |
|---|---|
| podpis v prohlížeči, ověření na serveru stejným kódem | zápis do dvou ze tří úložišť (jedna databáze a jedno úložiště souborů) |
| kontrola schématu v klientovi i na serveru ze stejné definice | svědci (seznam podepisuje jen instance) |
| minutový podepsaný seznam otisků | studená kopie |
| expirace, smazání autorem, úklid po lhůtě, stažení | klíč města rozdělený mezi držitele (v demu jeden klíč v proměnné prostředí) |
| oprávnění podle stupně, členství a klíčů agentů | identifikátory `did:demo:…` nejsou v žádném skutečném adresáři |
| revokace klíče od okamžiku přijetí | neveřejné záznamy server vidí; šifrování obsahu je věc klienta |

## Proměnné prostředí

Viz [.env.example](../../.env.example). Bez klíčů v prostředí server klíče vygeneruje a uloží do `data/keys.json`. Pro nasazení je nastav.

## Příkazy

- `pnpm --filter @beroun/records test`: testy podpisu, kanonické podoby, schémat a lexikonů.
- `pnpm --filter @beroun/records overview`: přegeneruje TYPES.md po změně typu.

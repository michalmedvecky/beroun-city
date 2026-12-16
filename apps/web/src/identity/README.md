# Identita v klientovi

Balík 03. Kdo jsi v demu, jaký máš stupeň a jak se přepínáš mezi postavami. Server část je v [apps/server/src/features/identity](../../../server/src/features/identity/README.md), obrazovky v [features/identity](../features/identity).

## Jak to funguje

- Při prvním otevření vznikne klíč zařízení (Ed25519 ve WebCrypto, nejde vytáhnout) v IndexedDB a anonymní identita. Žádný formulář.
- **Sloty klíčů:** `device` je tvoje vlastní identita, `persona:<id>` je postava z přepínače rolí, `pending` je nový klíč při připojení druhého zařízení nebo obnově. Přepnutí role nikdy nesmaže vlastní identitu.
- Aktivní identitu drží `identityStore` (`store.ts`). Přepíná ji `IdentityRuntime` podle role z přepínače. `recordsClient` ji bere přes `currentIdentity()`, takže každý `create` podepisuje za zvolenou identitu.
- Po resetu dema (server zapomene identity) se identita při dalším otevření zaregistruje znovu.

## Rozhraní pro ostatní balíky

```ts
import { useIdentity } from '../../identity/useIdentity';
const { tier, identity, nickname, instance, roleId, info, credentials } = useIdentity();
```

- `tier`: stupeň zvolené identity ve zvolené instanci (`anonymous`, `visitor`, `resident`, `citizen`). Server je tím jediným, kdo rozhoduje: ve funkci stupeň jen ukazuj, vynucuje ho server podle `minTier` typu záznamu.
- `identity`: číslo identity (`did:demo:…`). `info.memberships`: instituce, kde je členem, s rolí.
- `credentials[instance].guardian` / `.ageGroup`: dětský účet a věková skupina (čte jen dítě a rodič).
- Podepisovat se dál smí jen přes `useRecords().create`. Za instituci: `create(typ, tělo, { actingFor: institutionId })`.
- Registr funkcí: `audience: { tiers: ['visitor', 'resident', 'citizen'] }` už opravdu zamyká podle stupně.
- Postavy a jejich popisky: `demo/roles.ts`. Co postava dostane (stupeň, členství) je na serveru v `personas.ts`, id se musí shodovat.

Kámoši a podepsané kódy: `codes.ts` (`makeCode`, `checkPersonCode`, `peekCode`), čtení kámošů `data.ts` (`useFriendship`). Přesný seznam kámošů, které smí dítě mít, dává server: `GET /api/identity/friends/:id`.

## QR kódy

`qr.ts` kreslí (knihovna `qrcode`, SVG černé na bílém v každém vzhledu) a čte (knihovna `jsqr`) QR kódy. Kamera je `QrScanner` v `features/identity/components.tsx`. Kamera potřebuje https nebo `localhost`. Když kamera nejde, kód se vloží jako text.

## Testy

`pnpm --filter @beroun/web test` (QR kód projde kolečkem zápis, čtení) a Playwright `apps/web/e2e/identity.spec.ts` (první otevření, postavy, ověření, kámoši ve dvou oknech, revokace, obnova, instituce, federace).

# Identita na serveru

Balík 03. Serverová část je připojená na `/api/identity` (registr `apps/server/src/features/registry.ts`). Používá schémata z `@beroun/records` a `RecordService`, nemá vlastní tabulku dat, jen `identity_seen` (kdy kdo naposledy použil identitu, pro zánik anonymních).

## Co dělá

| Soubor | Co |
|---|---|
| `verify.ts` | ověření naoko: `POST /verify` (banka, státní identita), `/office/confirm` (úředník), `/parent/confirm` (rodič). Potvrzení podepisuje klíč instance. |
| `recovery.ts` | obnova po ztrátě mobilu: `/recovery`, `/recovery/confirm`, `/recovery/status`, `/recovery/finish`, `/recovery/stop`, `/recovery/pending`. Průběh žije v paměti serveru, výsledek (nový klíč, revokace) jsou skutečné záznamy. |
| `directory.ts` | postavy (`/personas/setup`), instituce (`/institutions`), kámoši (`/friends/:id`), děti (`/children`), hledání (`/lookup`), `by-key`, `seen`. |
| `hooks.ts` | kontroly při příjmu: kód kámoše u `friendship`, rodič u `guardianSettings` a u receptu pro dítě. |
| `lifecycle.ts` | zánik anonymní identity: klíče anonymní identity bez použití zamkne. |
| `issue.ts` | co dělá ověřovací služba: vydání potvrzení, založení instituce, uznání mezi instancemi. |
| `state.ts` | čtení stavu ze záznamů (`friendsOf`, `effectiveFriends`, `guardianOf`, `isOfficial`, …). |

Požadavky, které chtějí identitu, nesou `Authorization: Signed <kód>` (jako čtení neveřejných záznamů, viz packages/records/README.md).

## Pro další balíky

- `effectiveFriends(records, identity)` je seznam kámošů, kteří počítají (u dítěte jen schválení rodičem). Exportuje ho `features/identity/index.ts`.
- `guardianSettingsOf(records, child)`: nastavení rodiče. Reakce dítěte na nabídky (`allowOfferReactions`) má vynutit balík 06 ingest hookem.
- `isOfficial(records, identity, instance)`: je člen úřadu nebo odboru instance.
- `ensureFederation(records)`: uznání Berouna a Králova Dvora se vydá při prvním požadavku na `/api/identity`; balík 04 ho může zavolat i po resetu.

## Nastavení

Proměnné `ANONYMOUS_IDENTITY_TTL_SECONDS`, `RECOVERY_WAIT_SECONDS`, `RECOVERY_ALLOW_SKIP`, `ANONYMOUS_EXPIRY_INTERVAL_SECONDS`, popis v [.env.example](../../../../../.env.example).

## Testy

`pnpm --filter @beroun/server test`: ověření, kódy (podvržený, cizí, prošlý), rodič a dítě, kámoši, federace, obnova všemi cestami, revokace, instituce, postavy, zánik anonymní identity.

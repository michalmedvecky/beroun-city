# Rozhodování v klientovi

Balík 09. Cesta `/app/rozhodovani`, obrazovky v této složce, server v [apps/server/src/features/voting](../../../../server/src/features/voting/README.md).

- `ballot.ts`: strana voliče. Zaslepení a odslepení lístku (`@cloudflare/blindrsa-ts`), jednorázový klíč hlasu, lístek a potvrzenka v `localStorage` podle identity.
- `recount.ts`: „přepočítat u mě“, nezávislé na serveru. Stáhne seznam hlasů a veřejné klíče, ověří podpis každého lístku a spočítá výsledek. Čistá funkce `countVotes` má test.
- `VoteBox.tsx`: výběr, tlačítko Hlasovat a tři kroky. `PollParts.tsx`: výsledky, seznam hlasů, přepočet.
- `Workplace.tsx`: jednoduché pracoviště člena instituce (vypsat hlasování, zapsat závazek, odpovědět na návrh).

## Pro ostatní balíky (`exports.ts`)

```ts
import { WeeklyQuestionCard, LiveParticipants, InstitutionDebts, weeklyXRayNote } from '../voting/exports';
```

- `WeeklyQuestionCard` karta otázky týdne do ranního přehledu (`compact` pro displej: bez hlasování).
- `LiveParticipants` živý počet účastníků otázky týdne (displej).
- `InstitutionDebts` dluhy a splněné závazky jedné instituce (`institution` je její id), na stránku instituce.
- `weeklyXRayNote` věta do rentgenu obrazovky, která kartu ukazuje.

Testy: `pnpm --filter @beroun/web test`, Playwright `apps/web/e2e/voting.spec.ts`.

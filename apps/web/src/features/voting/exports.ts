/**
 * What other packages may use from voting (08 Dnes v Berouně, 14 displej):
 * - `WeeklyQuestionCard`: the weekly question with live participants; `compact` for a display (no voting).
 * - `LiveParticipants`: live count of participants of the weekly question.
 * - `InstitutionDebts`: debts and promises of one institution, for its page.
 * - `weeklyXRayNote`: what to add to the x-ray of the screen that shows the card.
 */
export { WeeklyQuestionCard, LiveParticipants } from './WeeklyCard';
export { InstitutionDebts } from './Debts';
export const weeklyXRayNote =
  'Karta otázky týdne čte vyhlášení hlasování (city.beroun.vote.poll) a počet vydaných lístků (city.beroun.vote.ballotIssuance); hlasování z karty vytváří záznamy hlasování balíku 09 (viz rentgen Hlasování). Výsledek se ukáže až od prahu hlasů, tajnost vůči serveru dema je naoko.';

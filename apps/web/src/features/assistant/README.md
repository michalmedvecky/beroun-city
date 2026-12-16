# Medvěd (balík 12)

Asistent, který odpovídá textem i hlasem jen z veřejného obsahu: převzatý obsah webu města, veřejné dotazy s odpovědí radnice, akce, místa a jízdní řády. Obrazovka je na `/app/medved`, server na `/api/assistant`. AI moderátor je v [`../moderator`](../moderator) (obrazovka odvolání `/app/moderace`) a na serveru v `apps/server/src/features/moderator`. Server MCP pro jiné asistenty popisuje [MCP.md](../../../../server/src/features/assistant/MCP.md).

## Rozhraní pro ostatní balíky

**„Zeptej se Medvěda“ na webu města (balík 13), v průvodci (balík 11) a jinde.** Odkaz na `/app/medved?q=<otázka>`: obrazovka se otázku zeptá sama hned po otevření. Bez `q` se jen otevře.

```tsx
import { AskMedvedLink } from '../assistant/AskMedvedLink';
import { medvedHref } from '../assistant/api';

<AskMedvedLink />                                        // „🐻 Zeptej se Medvěda“
<AskMedvedLink question="Kdy jede vlak na Karlštejn?" /> // rovnou s otázkou
<AskMedvedLink question={q} className={mojeTrida}>Zeptej se Medvěda</AskMedvedLink>
navigate(medvedHref('Kdy otevírá muzeum?'));             // jen adresa
```

Odkaz má `data-testid="ask-medved"`. Vede do aplikace, protože tam je rentgen, hlas a předání na radnici.

**Displej (balík 14).** `MedvedDisplayPanel` z [DisplayPanel.tsx](DisplayPanel.tsx): dotaz nahlas, odpověď nahlas i textem. Zatím je vložený na `/displej` pod úvodní text.

**Konverzace (balík 07).** Medvěd čte jen konverzace, do kterých ho někdo pozval („Pozvat Medvěda“), a odpoví jen na zprávu, která ho osloví: „Medvěde, …“, „@medvěd …“ nebo „🐻 …“. Odpověď podepisuje agent `assistant` a jde všem v konverzaci. Do API jde jen otázka a veřejné výňatky, nic z konverzace.

**Předání na radnici.** Když Medvěd neví, nabídne „Zeptej se radnice“: odkaz `/app/urad/zeptej-se?dotaz=<název>&text=<text>` předvyplní formulář veřejného dotazu (balík 07, `Ask.tsx`).

## Jak Medvěd odpovídá

1. Hledá v obsahu (SQLite FTS5, lehký český stemmer, váha podle vzácnosti slova). Nenajde nic dost blízkého: „nevím“ a nabídne radnici. API se nevolá.
2. Bez klíče OpenAI, po vyčerpání denního stropu, po limitu otázek na člověka nebo při výpadku API vrátí **připravenou odpověď** (30 kusů v `apps/server/src/features/assistant/stored.ts`), když nějaká sedí, jinak „nevím“ a odkazy na nalezené zdroje.
3. S klíčem pošle do API jen otázku a výňatky. Odpověď bez odkazu na zdroj se nepustí. Politické otázky odmítne.

Rentgen ukáže přesně to, co odešlo do API, nebo že se API nevolalo.

## Co je naoko

- Nic se nezkoušelo proti skutečnému API OpenAI, jen proti falešnému serveru v testech.
- Hlas používá rozhraní prohlížeče. V Safari na iPhonu nevyzkoušené.
- Na skutečném obsahu webu města nebylo hledání měřené, obsah v demu chybí, dokud někdo nespustí `pnpm import:data`.

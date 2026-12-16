# Poznámky balíku 12 (Medvěd)

## Nic neběželo proti skutečnému API OpenAI

Při práci nebyl k dispozici klíč a `api.openai.com` z prostředí nejde. Všechno, co volá API, je napsané podle nainstalované sady `openai` 7.76.0 (Responses API pro odpovědi, moderační rozhraní pro štítky) a otestované jen proti falešnému serveru (`apps/server/src/features/assistant/fake-openai.ts`). **Ruční sadu otázek musí pustit člověk s klíčem:** `OPENAI_API_KEY=… DATA_DIR=… pnpm --filter @beroun/server assistant:manual` na databázi po `pnpm seed` a nejlépe po `pnpm import:data`. Skript (`manual/questions.ts`, `manual/run.ts`) položí 20 otázek z obsahu a 5 mimo, uloží výsledek do `$DATA_DIR/assistant-manual-<čas>.json` a vypíše útratu podle cen z nastavení. Skutečnou útratu je potřeba přečíst v přehledu OpenAI a výsledek i útratu dopsat do pull requestu. Bez klíče skript skončí kódem 2 a nic nevolá.

## Model a ceny

Výchozí model je `gpt-5.4-mini` (`OPENAI_MODEL`), moderace `omni-moderation-latest`. Model jsem vybral podle seznamu modelů v typech sady, ne podle živé dokumentace (ta nebyla dostupná). Ceny za token pro výpočet stropu (`OPENAI_PRICE_*_PER_MTOK`, výchozí 2 a 8 USD za milion) jsou odhad a před prezentací je potřeba je porovnat s ceníkem. Strop se počítá předem z odhadu tokenů (rezervace) a po odpovědi z počtu tokenů, který vrátí API. `OPENAI_REASONING_EFFORT` (výchozí `low`) jde vypnout prázdnou hodnotou pro modely, které ho neznají.

## Vyhledávání podkladů (bod 5)

Rozhodnutí: plnotextové hledání SQLite FTS5 v paměti, nad lehce ostemovanými slovy (zjednodušený český stemmer podle Dolamic a Savoy, bez diakritiky, stop slova včetně tázacích slov a slova „město“), dotaz po kmenech jako předpony, řazení bm25 s vyšší vahou nadpisu. Aby Medvěd nebral podklady, které s otázkou sdílí jen obecné slovo, musí podklad pokrýt aspoň 40 % otázky, kde se slova váží podle vzácnosti (IDF). Bez vektorů a bez dalšího volání API: je to zadarmo, offline a výsledek jde vysvětlit v rentgenu. Index se staví z převzatého obsahu (`imported`), veřejných dotazů s odpovědí, veřejných akcí, míst a jízdních řádů z `data/open/transport.json` a obnoví se při novém záznamu těch druhů.

Měření: skutečný obsah webu města v demu není (import nikdo nespustil), takže **kvalita hledání na skutečném obsahu není změřená.** Měřil jsem ruční sadou na seedu proti falešnému API, které vrací začátek prvního podkladu. Z 20 otázek z obsahu prošlo 9: 6 z 10 otázek na seed (3 neprošly jen proto, že falešné API nevrací datum akce, které sada čeká) a 3 z 10 otázek, které potřebují import (zbytek správně „nevím“ nebo připravená odpověď, protože podklady chybí). Z 5 otázek mimo podklady 4 skončily „nevím“ bez volání API; „Jaké je hlavní město Austrálie?“ prošlo hledáním přes slovo „hlavní“ a s ostrým modelem spoléhá na pokyn odpovědět `NEVÍM`. Zkoušel jsem tvrdší pravidla (vyřadit časté kmeny, víc vážit slova, která v obsahu nejsou), na malém seedu ale zhoršila otázky z obsahu, tak jsem je nevzal. Po importu stojí za to sadu pustit znovu a práh (`minCoverage`) případně posunout.

## Odpověď jen se zdrojem (bod 3)

Model musí citovat podklady jako `[1]`. Server text pouští ven průběžně, ale až od chvíle, kdy v něm je platný odkaz na podklad. Odpověď bez odkazu se nepošle a místo ní přijde „nevím“ s předáním na radnici. Odpověď `NEVÍM` nebo `POLITIKA` od modelu se nahradí vlastním textem.

## Připravené odpovědi (bod 8)

30 odpovědí v `apps/server/src/features/assistant/stored.ts`. Část je o funkcích aplikace (odkazy na obrazovky dema), část o dopravě, muzeu, úřadu a okolí podle průzkumu veřejných dat; ty nesou větu „Stav podle průzkumu veřejných dat k 15. 12. 2026“ a odkaz na zdroj. Před prezentací je potřeba je projít, jestli platí. Použijí se bez klíče, po stropu, po limitu otázek, při výpadku API a když hledání nic nenajde a otázka sedí na připravenou. Rozhraní je označí „Připravená odpověď“ a rentgen řekne, že se API nevolalo.

## Identita pro limit otázek

Limit na identitu počítá server podle podpisu dotazu (`Authorization: Signed`, když ho klient pošle), jinak všechny nepodepsané dotazy sdílí jedno počítadlo „unsigned“. Identifikátor do API nejde, zůstává jen v tabulce limitů.

## Hlas (bod 9)

Rozhraní prohlížeče (rozpoznání a syntéza řeči). Zkoušené jen v Chromiu bez mikrofonu, takže jen to, že se při nedostupnosti ukáže text. **V Safari na iPhonu nevyzkoušené**, tamní rozpoznání řeči má podle dokumentace omezení (vyžaduje gesto uživatele, v PWA nemusí fungovat). Když hlas nejde, obrazovka to napíše a nabízí psaní.

## Konverzace a případy (bod 10)

Medvěd odpovídá jen v konverzaci, kde je pozvaný (záznam `medved-invited` z balíku 07) a kde je agent `assistant` mezi příjemci. Server mu povolí psát jen tam (úprava v `apps/server/src/features/messages/index.ts`). Odpovídá jen na zprávu, která ho osloví („Medvěde, …“), aby neodpovídal na každou zprávu. **V případech (soukromá konverzace s úřadem) tlačítko „Pozvat Medvěda“ není**, to je rozhraní balíku 07; serverová část by fungovala stejně. Otázka: má Medvěd do případu vůbec smět, když tam píše úřad?

## Moderátor (body 13 až 17)

- Štítky podepisuje agent `moderator`. Bez klíče OpenAI rozhoduje zástupka se seznamem slov převzatá od balíku 05 (`matchRule`), s klíčem moderační rozhraní OpenAI a k němu pravidla platformy (`moderator/classify.ts`, veřejně na `/api/moderator/rules`) jedním voláním modelu v rámci stropu.
- **`FEED_MODERATION_STUB`:** rozhodl jsem, že zástupka balíku 05 se už nevolá sama, štítky vydává jen moderátor. Proměnná teď znamená „bez klíče použij seznam slov“ (výchozí ano). `false` zástupku vypne: příspěvky pak zůstanou bez štítku, viditelné, a čekají ve frontě, dokud klíč nebude. Soubor `feed/moderation-stub.ts` zůstal, moderátor z něj bere seznam slov.
- Výpadek API: příspěvek zůstane viditelný a ve frontě (`moderator_queue`), další pokus po 5 s, 10 s, … nejvýš po 5 minutách.
- Štítky v zadání (v pořádku, skrýt, politická propagace, nevhodné pro děti) jsou užší než výčet ve schématu (navíc urážka, výhrůžka, nahota, spam). Používám celý výčet ze schématu, aby čtenář viděl konkrétní důvod.
- **Odvolání rozhoduje člověk** jako člen úřadu nebo odboru (štítek s `actingFor`, pravidlo balíku 02). Samostatná role „moderátor“ v demu není. Obrazovka `/app/moderace` ukáže odvolání a zrušení nebo potvrzení. Otázka na zadavatele: kdo má být moderátorem v ostrém provozu?
- Server nově odmítne štítek, který ruší (`negates`) štítek jiného příspěvku.
- Fotky a videa moderátor neposílá, čte jen text.
- **Příspěvky dětí v demu šifrované nejsou** (balík 05/03), takže je moderátor čte. Šifrované a neveřejné příspěvky nečte, to je otestované. Rentgen moderace to říká.

## Server MCP (bod 18)

Oficiální sada `@modelcontextprotocol/server` 2.5.0 (verze 2), přenos Streamable HTTP na `/api/mcp`. Přístupový kód jde poslat jako `Authorization: Bearer <kód>`; tohle platí jen pro `/api/mcp` (úprava v `apps/server/src/access.ts`). Návod v `apps/server/src/features/assistant/MCP.md`. Připojení z Claude Code a z inspektoru jsem nezkoušel, jen klientem ze stejné sady v testu.

## Úpravy souborů jiných balíků

- `apps/server/src/access.ts`: Bearer s přístupovým kódem pro `/api/mcp`.
- `apps/server/src/features/feed/index.ts` a `feed.test.ts`: zástupka moderátora se nespouští, test připojí skutečného moderátora; čistý příspěvek teď dostane štítek `ok`.
- `apps/server/src/features/messages/index.ts`: agent `assistant` smí psát jen do konverzace, kam byl pozvaný.
- `apps/web/src/features/office/Ask.tsx`: předvyplnění z `?dotaz=` a `?text=`.
- `apps/web/src/features/messages/Thread.tsx` a `xray.ts`: text u pozvání Medvěda říká, jak ho oslovit.
- `apps/web/src/surfaces/display/DisplaySurface.tsx`: panel Medvěda na displeji. Displej dělá balík 14, ať si ho umístí, jak potřebuje (`MedvedDisplayPanel`).

## Vstup z webu města a průvodce (bod 1)

Odkaz a komponenta jsou připravené (`AskMedvedLink`, `medvedHref`, `/app/medved?q=…`, popis v `apps/web/src/features/assistant/README.md`). Na `/` a `/pruvodce` jsem je nevložil, ty plochy staví balíky 13 a 11 souběžně.

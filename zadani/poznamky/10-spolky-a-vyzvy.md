# Poznámky k balíku 10 Spolky a výzvy

## Změny schémat balíku 02 (jen přidávají)

Zadání 10 chce přihlášky dětí, nabídky dobrovolnické práce, potvrzení hodin a výměnu kreditu. Pro nic z toho schéma nebylo, AGENTS.md zakazuje tabulku bokem, proto čtyři nové typy v `packages/records/src/types/services.ts` (přegenerovaný `TYPES.md`). Nic z existujících typů se nezměnilo.

- `city.beroun.community.enrollment` (přihláška): žádost „chci se přidat“ nebo přihláška dítěte do oddílu (bez `course`) či kroužku a tábora (`course` je akce spolku). Neveřejná. Píše žadatel (rodič) a spolek; stav určuje poslední rozhodnutí spolku a poslední slovo žadatele (`resolveEnrollment`).
- `city.beroun.community.volunteerShift` (nabídka práce): veřejná, píše člen instituce.
- `city.beroun.community.hoursConfirmation` (potvrzení hodin): neveřejná (dobrovolník a instituce), píše člen instituce. Kredit je součet potvrzených hodin minus výměny.
- `city.beroun.community.rewardRedemption` (výměna kreditu): neveřejná, píše člověk. Odměny jsou pevný seznam `HOURS_REWARDS` v `packages/records/src/community.ts` (vymyšlené, naoko).

Navíc sdílený soubor `packages/records/src/community.ts`: odměny, stav přihlášky, výpočet kreditu a konstanty měnícího se kódu. Klient i server musí číst totéž.

## Otázky na zadavatele

**Jak dlouho platí kód odznaku.** Zvolil jsem 30 vteřin s tolerancí hodin 5 vteřin (`BADGE_CODE_SECONDS`, `BADGE_CODE_SKEW_MS`). Obrazovka pořadatele vyrobí nový kód nejpozději 15 vteřin před koncem. „Minutu starý kód neprojde“ tím platí s rezervou. Vyfocený kód jde do půl minuty poslat dál a projde; víc demo nehlídá (rentgen to říká). Jestli má být kód u mnoha lidí jednorázový nebo vázaný na polohu, je otázka pro ostrý provoz.

**Odznaky neexpirují.** Navazuje na rozhodnutí balíku 02 (anonymní identita si je odnese po ověření). Je v rozporu s „ostatní nejdéle rok“ z docs/01-principy.md; řešení zůstává u zadavatele.

**Veřejnost odznaku.** Záznam se nemění. Přepnutí „ukázat na profilu“ vytvoří nový záznam odznaku se stejným důkazem (kód) a starý odvolá záznamem `retraction`. Server pustí opakovaný kód jen pro tentýž odznak téže identity. Odvolání veřejně prozradí otisk původního (neveřejného) záznamu, ne jeho obsah.

**Soutěž skupin.** Skupina je instituce druhu spolek nebo škola, počítají se členové s rolí správce nebo člen. „Třída“ je v demu škola s členy. Součet zahrnuje i odznaky, které si členové nechali neveřejné; z čísla ale nikdo jednotlivce nepozná. Žebříček jednotlivců není, jak zadání chce.

**Okruh „jdu taky“.** Záznam je neveřejný s okruhem kámošů v době klepnutí (server to vynutí). Počet a jména počítá server pro čtenáře zvlášť (`GET /api/calendar/events/:hash/going`): kámoši jménem, ostatní číslem. Jména kámošů, kteří se stali kámoši později, se tedy po obnovení stránky ukážou, živá změna ale přijde jen těm v okruhu. Seed (balík 04) ukládá „jdu taky“ jako veřejné záznamy. Ty server počítá do čísla stejně, ale jsou čitelné všem; nové záznamy už veřejné být nesmějí.

**Role „rodič“.** Rodič není člen spolku, jeho role plyne z přihlášky dítěte a z dětského účtu (credential s `guardian`). Člen s rolí „jen čtení“ docházku nevidí.

**Platba za kroužek** je tlačítko, které zapíše `paid: true`. Skutečné platby jsou mimo rozsah.

**Převzatá data.** Kalendář určuje zdroj podle záznamu: akce se `source` je „Otevřená data“, akce spolku nebo instituce podle jejího druhu, jinak kámoš nebo člověk. Akce z webu města a muzea bude v kalendáři, až poběží skutečný import (`pnpm import:data`, viz poznámky 04). Dnes tam jsou jen akce ze seedu.

## Zástupky a místa napojení

- **Příspěvky spolku (balík 05).** Stránka spolku čte záznamy `post` s `actingFor` spolku a umí napsat nový s `context: club:<id>`. Je to nejmenší seznam. Balík 05 má přijít s plným zobrazením a moderací; místo napojení je komponenta `Posts` v `apps/web/src/features/clubs/ClubPage.tsx`.
- **Album po akci.** Je to příspěvek (`post`) s `context: album:<hash akce>` a fotkami. Server (`clubs/index.ts`) pustí jen toho, kdo na akci šel. Klient album skládá z posledních 400 příspěvků obou instancí a filtruje v prohlížeči; balík 05 by měl umět dotaz podle kontextu.
- **Přezdívky postav.** Postavy z přepínače nemají záznam s přezdívkou, v seznamech se ukážou jako zkrácené číslo identity (jen dětský účet má jméno ze serveru). Patří to k otevřené otázce balíku 14 (zabydlení postav).
- **Zkouška bez druhého telefonu.** Tlačítka „simulovat“ v Odznacích podepisují kód klíčem postavy Trenér Honza v tomhle prohlížeči.

## Co jsem neudělal a proč

- **Seed nových typů.** Seed (balík 04) nezná přihlášky, nabídky práce ani potvrzení hodin. Demo bez nich funguje, nabídky práce a přihlášky vzniknou při zkoušce přes přepínač rolí. Doplnit je má balík 04 nebo 14.
- **Skutečný QR sken kamerou** jsem neověřil (sandbox nemá kameru). Kód se čte stejným `QrScanner` jako u kámošů (balík 03), vložení textu a simulace jsou ověřené v Playwrightu.
- **Opakované termíny** jsou N samostatných akcí, ne jedno pravidlo opakování: schéma akce opakování nezná.
- **Odměny od města** jsou vymyšlené a jejich seznam je pevný v kódu.
- **Děti v soupisce kroužku.** Docházka se bere z oddílu (přihláška bez kroužku); děti přihlášené jen na kroužek na soupisce tréninku nejsou.

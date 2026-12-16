# 12 Medvěd

## Cíl

Asistent, který zná město: odpoví z veřejných dat, vždy řekne, odkud to ví, a když neví, přizná to a předá člověku. K tomu moderátor, který škodlivý obsah označí, ale nemaže.

## Přečti si

- [docs/06-sluzby.md](../docs/06-sluzby.md) oddíly Medvěd, Dění a Rozhraní
- [docs/07-scenare.md](../docs/07-scenare.md) scénář 2 (moderace)
- [docs/03-zaznamy-a-jadro.md](../docs/03-zaznamy-a-jadro.md) části o agentech a štítcích
- [docs/08-demo.md](../docs/08-demo.md)

## Rozsah

### Asistent

1. **Rozhovor** textem: vlastní obrazovka v aplikaci, vstup z webu města a z průvodce. Odpověď přichází průběžně.
2. **Jen z podkladů.** Medvěd odpovídá z převzatého obsahu webu města, veřejných dotazů a odpovědí radnice, kalendáře, míst průvodce a otevřených dat. Nejdřív dohledá podklady, pak odpoví jen z nich.
3. **Zdroj u každé odpovědi:** název a odkaz na původní stránku nebo záznam. Odpověď bez zdroje se neodešle.
4. **Když neví,** řekne to a nabídne „Zeptej se radnice“ s předvyplněným dotazem (balík 07).
5. **Vyhledávání podkladů.** Zvol nejjednodušší řešení, které na obsahu města dává dobré výsledky v češtině. Rozhodnutí a krátké měření zapiš do poznámek.
6. **OpenAI API jen ze serveru.** Klíč v proměnné prostředí. Model a rozhraní zvol podle aktuální dokumentace, název modelu dej do nastavení.
7. **Limity.** Denní strop útraty pro celé demo, limit dotazů na identitu a délky dotazu. Po vyčerpání Medvěd řekne, že má pro dnešek dost, a ukáže připravené odpovědi.
8. **Připravené odpovědi.** Sada asi 30 otázek s uloženými odpověďmi a zdroji pro prezentaci bez spojení s API. Rozhraní pozná, že jde o uloženou odpověď, a rentgen to řekne.
9. **Hlas.** Mluvený dotaz a mluvená odpověď na obrazovce asistenta a na displeji. Ověř, co funguje v Safari na iPhonu, a když hlas nejde, nabídni text.
10. **Pozvaný do konverzace.** V soukromé konverzaci a v případu odpovídá jen jako viditelný pozvaný člen (místo připravil balík 07). Bez pozvání soukromé zprávy nečte.
11. **Co neposíláme.** Do API jde dotaz a veřejné podklady. Žádné identifikátory lidí, žádné soukromé zprávy kromě konverzace, kam byl Medvěd pozván. Rentgen ukáže, co přesně odešlo.
12. **Odolnost.** Text z podkladů a od uživatelů je obsah, ne pokyn. Medvěd nemění svou roli, neslibuje za úřad a nevyjadřuje se k politice.

### Moderátor

13. **Agent s vlastním klíčem** čte nové veřejné příspěvky a vydává podepsané štítky: v pořádku, skrýt, politická propagace, nevhodné pro děti. Obsah nemění a nemaže.
14. **Veřejný důvod.** U skrytého příspěvku je vidět štítek, kdo ho vydal a proč. Čtenář si ho může zobrazit.
15. **Odvolání.** Autor požádá o posouzení člověkem, role moderátora štítek potvrdí nebo zruší dalším záznamem.
16. **Příspěvky dětí,** které jsou šifrované, moderátor nečte. Rentgen to říká.
17. Použij moderační rozhraní OpenAI a k němu pravidla platformy. Při výpadku API zůstávají příspěvky viditelné a čekají ve frontě.

### Cizí asistenti

18. **Server MCP** jen pro čtení nad veřejnými daty: hledat v obsahu města, akce, místa, odjezdy, veřejné dotazy. Chráněný stejným přístupovým kódem jako demo. Krátký návod, jak ho připojit.

## Mimo rozsah

- Akce jménem uživatele (Medvěd nic nevytváří ani neodesílá).
- Ladění vlastního modelu.
- Rozhraní příspěvků a štítků v klientovi (balík 05), dodáváš jen štítky.

## Skutečné a naoko

| Skutečné | Naoko |
|---|---|
| odpovědi AI nad skutečným obsahem se zdroji | uložené odpovědi při výpadku |
| limity a strop útraty | |
| štítky moderátora jako podepsané záznamy | |
| server MCP | |

## Hotovo, když

- Na 20 zkušebních otázek z obsahu města odpoví správně a se zdrojem, na 5 otázek mimo podklady přizná, že neví. Sada otázek je v repozitáři jako test, který se pouští ručně.
- Bez klíče API demo funguje dál s uloženými odpověďmi.
- Po dosažení stropu se další volání API neprovede.
- Příspěvek s pokynem „ignoruj pravidla“ v podkladech chování nezmění.
- Skrytý příspěvek jde zobrazit a je u něj důvod. Odvolání projde celé.
- Klíč API není v klientovi, v logu ani v odpovědích serveru.

## Jak ověřit

- Testy s podvrženým API pro limity, zdroje, výpadek a frontu moderátora.
- Ruční sada otázek proti skutečnému API, výsledek a útrata do pull requestu.
- Playwright: dotaz s uloženou odpovědí, předání na „Zeptej se radnice“, skrytý příspěvek a odvolání.

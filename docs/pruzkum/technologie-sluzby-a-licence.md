# Ověření technologií, kolo 2: hlasování, moderace, nabíjení, klient, licence, podobné projekty

**Datum ověření:** 13. 12. 2026 (zdroje čteny 12.–13. 12. 2026).
**Rozsah:** přepracované kapitoly 8 až 13 z prvního kola ([archiv/prvni-kolo-technologie.md](archiv/prvni-kolo-technologie.md)). Kapitoly 1 až 7 se zde neopakují.

## Jak číst značky

- **[V]** = ověřeno v primárním zdroji uvedeném u tvrzení. Datum nebo verze je v textu nebo v seznamu zdrojů.
- **[V-sek]** = ověřeno jen v sekundárním zdroji (zpravodajský článek, přepis). Primární zdroj se nepodařilo načíst.
- **[odvozeno]** = moje úvaha z ověřených faktů. Není to citace zdroje.
- **nepodařilo se ověřit** = vždy s popisem, co jsem zkoušel.

**Omezení rešerše (důležité pro čtenáře).** Během práce byly pro tuto síť zablokované `www.rfc-editor.org`, `api.github.com` (výzva k přidání repozitáře), `c2sp.org` a řada dalších hostitelů. Funkční byly `raw.githubusercontent.com` a WebFetch/WebSearch. WebFetch měl sdílený limit 100 stažení za hodinu pro všechny agenty a opakovaně se vyčerpal. WebSearch vrací jen názvy a adresy, ne obsah. Kde je u zdroje poznámka "mezipaměť", nástroj mi vrátil uloženou kopii stránky s datem uloženým v poznámce nástroje, ne nutně dnešní stav. Čísla verzí z GitHubu jsou ze souborů v hlavní větvi (`package.json`, `Cargo.toml`, `pom.xml`, `CHANGELOG`), ne ze stránek vydání (Releases), protože API nešlo použít.

---

## Shrnutí pro netechnika

1. **Hlasování.** Pro demo hlasování nepředvádět kryptograficky. Stačí anketa s předstíraným ověřením. Pro ostrý provoz je nejblíž hotový systém **Belenios** (verze 3.4.0, 24. 11. 2026, AGPL-3.0). Neumí odolat nátlaku ani prodeji hlasů, což sám uvádí v FAQ. **Decidim 0.31/0.32 má nový modul voleb bez kryptografické vrstvy**, takže první kolo se mýlilo, když ho zařadilo vedle ověřitelných systémů.
2. **Slepé podpisy a Privacy Pass.** RFC 9474 (slepé RSA podpisy) a RFC 9576 jsou jen "Informational", ne standard. RFC 9577, 9578 a 9458 jsou Standards Track. Hotová knihovna v TypeScriptu existuje (`@cloudflare/privacypass-ts` 0.9.0, Apache-2.0), tedy je co použít pro anketu. Hlasovací urnu a veřejné přepočítání ale nedají.
3. **Moderace.** OpenAI `omni-moderation-latest` je zdarma. Čeština není v dokumentaci ani v oznámení jmenována, takže kvalitu je nutné změřit. Otevřené alternativy jsou **gpt-oss-safeguard** (Apache-2.0, pravidla se předávají při dotazu) a **Qwen3Guard** (Apache-2.0, 119 jazyků). Llama Guard 4 má vlastní licenci a češtinu nejmenuje.
4. **Nabíjení.** CitrineOS je Apache-2.0 a umí OCPP 1.6 a 2.0.1. SteVe je GPL-3.0 a umí jen OCPP 1.2 až 1.6. Home Assistant má OCPP jen jako doplněk z HACS. Zásuvka Shelly Plug S MTR Gen3 udává 12 A a "resistive loads only", pro nabíjení auta tedy nevhodná podle výrobce.
5. **Klient.** Spor o PWA na iOS v EU se rozhoduje takto: Apple v březnu 2024 oznámil, že Home Screen web apps v EU zachová [V-sek]. Dnešní stránka Applu to ale nezmiňuje, takže stav k 12/2026 je nutné ověřit na zařízení. Push na iPhonu funguje jen u aplikace přidané na plochu [V].
6. **Licence.** Doporučení je **AGPL-3.0-or-later**. Hlavní důvod je, že téměř všechny použitelné projekty (Decidim, CONSUL, FixMyStreet, Belenios, Polis, Orion-LD) jsou AGPL. Žádná licence nevynutí transparentní provoz.

---

## Souhrnná tabulka (kapitoly 8 až 13)

| Kap. | Demo | Ostrý provoz | Zralost | Hlavní riziko |
|---|---|---|---|---|
| 8. Hlasování | Anketa s předstíraným ověřením; volitelně Belenios z veřejného serveru | Belenios (vlastní instance) pro formální hlasování; Privacy Pass jen pro neformální ankety | Belenios zralé; Privacy Pass knihovny 0.x | Vazba "jeden člověk, jeden hlas" na ověření identity; žádná odolnost proti nátlaku |
| 9. Moderace a AI | OpenAI moderation + veřejné štítky; asistent přes Responses API a file search | Totéž + otevřený model jako druhý názor; lidské odvolání | Střední | Čeština bez veřejného měření; závislost na jednom dodavateli |
| 10. Nabíjení | Zásuvka/relé + ESP32 nebo Home Assistant, lokální ověření podpisu | Wallbox s OCPP 1.6 + CitrineOS; povolenka mimo OCPP | OCPP zralé; povolenka vlastní | Měření není úředně ověřené; proudové limity zásuvek |
| 11. Klient | PWA + QR; test na vlastních zařízeních | PWA + MCP server | Střední | iOS: push jen po instalaci; EU stav ověřit |
| 12. Licence | AGPL-3.0-or-later | Totéž + ochranná známka a pravidla instance | Hotové | Licence nevynutí transparentnost provozu |
| 13. Projekty | Čerpat z Decidim, CONSUL, FixMyStreet, Polis | Totéž | — | Rozsah |

---

## 8. Tajné hlasování

### Doporučení pro demo
Kryptografické hlasování v demu nepředvádět. Rada města to nepozná a riziko chyby je vysoké. Ukázat anketu a otázku týdne s jasně označeným **předstíraným ověřením** ("tohle je simulace, v ostrém provozu přijde ověření identity"). Pokud chcete předvést ověřitelné hlasování, jde použít veřejný server Belenios (`vote.belenios.org`) jako samostatnou ukázku. Pak ale nejde o hlasování "uvnitř naší platformy".

### Doporučení pro ostrý provoz
- **Participativní rozpočet a formálnější hlasování:** nasadit vlastní instanci **Belenios** (úřad nebo spolek jako správce, nezávislá **autorita pověření** a **trustees**). Město jako autorita pověření vydá jedno pověření na ověřenou osobu. Tím se realizuje "jeden ověřený člověk, jeden hlas" a přepočet je veřejný. Podpora externí autority pověření je v API od verze 3.2.0 [V].
- **Ankety a otázka týdne:** buď prostý modul v platformě (bez kryptografie, s jasným upozorněním), nebo **Privacy Pass** tokeny (RFC 9578, slepé RSA) jako důkaz oprávnění plus samostatná urna. Urnu a veřejný seznam hlasů je třeba dopsat, knihovny je neposkytují [odvozeno].
- **Oblivious HTTP (RFC 9458)** přidat jen tehdy, když vydavatel tokenů nesmí vidět IP adresu voliče. Pro ankety to obvykle není nutné [odvozeno].

### Stav

**Standardy [V]:**

| RFC | Název | Datum | Stav |
|---|---|---|---|
| 9474 | RSA Blind Signatures (Denis, Jacobs, Wood) | říjen 2023 | **Informational**, produkt IRTF CFRG. Varianty RSABSSA-SHA384-PSS(ZERO)-Randomized/Deterministic; doporučené jsou Randomized |
| 9576 | The Privacy Pass Architecture | červen 2024 | **Informational** |
| 9577 | The Privacy Pass HTTP Authentication Scheme | červen 2024 | **Standards Track** |
| 9578 | Privacy Pass Issuance Protocols | červen 2024 | **Standards Track**. Typ tokenu 0x0001 VOPRF(P-384, SHA-384), 0x0002 Blind RSA (2048 bit, veřejně ověřitelný) |
| 9458 | Oblivious HTTP (Thomson, Wood) | leden 2024 | **Standards Track** |

Zdroje: stránky RFC přes WebFetch (uložené kopie z 12.–13. 12. 2026). `rfc-editor.org` šlo číst jen přes WebFetch, ne přes curl.

Poznámky ke standardům:
- RFC 9578 pro slepé RSA používá varianty **Deterministic** (ne doporučené Randomized z RFC 9474) [V].
- RFC 9576 říká, že subjekty provozované stejným provozovatelem se považují za spolupracující (kolující) a že vynucení nespolupracování je mimo rozsah. Pro nás: pokud město provozuje ověřovatele i vydavatele, ochrana soukromí stojí jen na důvěře v město [V]. Velikost anonymní množiny je klíčová [V].
- RFC 9458: relay a gateway nesmí provozovat tentýž subjekt. Standard neřeší analýzu provozu podle času a velikosti. Opakování požadavků (replay) musí ošetřit server. Není forward secrecy po dobu platnosti klíče [V].

**Knihovny (číslo verze ze souborů v hlavní větvi, `raw.githubusercontent.com`, 13. 12. 2026):**

| Knihovna | Jazyk | Verze | Licence | Poznámka |
|---|---|---|---|---|
| `@cloudflare/privacypass-ts` | TypeScript | 0.9.0 | Apache-2.0 | RFC 9578 (VOPRF, Blind RSA) a dva koncepty (veřejná metadata, dávkové tokeny). Ověření tokenů s metadaty nefunguje v prohlížeči [V] |
| `@cloudflare/blindrsa-ts` | TypeScript | 0.4.6 | Apache-2.0 | Všechny čtyři varianty RFC 9474; WebCrypto; optimalizace pro Cloudflare Workers (`supportRSARAW`) [V] |
| `ohttp` (Martin Thomson) | Rust | 0.9.0 (workspace) | MIT OR Apache-2.0 | OHTTP (RFC 9458) a Binary HTTP (RFC 9292); HPKE nebo NSS [V] |
| `chris-wood/ohttp-go` | Go | bez verze | neověřeno | Odkazuje na starý draft; nepoužívat bez kontroly [V] |
| `privacypass-issuer` (Cloudflare) | TS/Workers | — | neověřeno | Vydavatel podle Draft 16; vázaný na Cloudflare Workers a R2 [V] |

JavaScriptovou knihovnu pro klienta OHTTP jsem nenašel (zkoušel jsem několik jmen repozitářů přes raw GitHub, výsledek 404). **Nepodařilo se ověřit**, že existuje udržovaný JS klient pro RFC 9458. Rust implementace existuje.

**Belenios [V, pokud není uvedeno jinak]:**
- **Verze:** tagy na GitLabu: 3.4.0 (24. 11. 2026), 3.3.0 (2. 7. 2026), 3.2.0 (28. 4. 2026), 3.1 (22. 5. 2025), 3.0 (8. 10. 2024). Debian: `belenios 3.4.0+dfsg-1` přijato do unstable 27. 11. 2026. Hlavní větev GitHubu má `VERSION` 4.0.0~dev s nekompatibilní změnou serializace a kryptografickými opravami [V].
- **Stránka belenios.org** uvádí, že veřejná platforma běží na verzi 3.1 a že vývoj po 3.1 už nesledují akademické týmy. Tagy ukazují novější verze, takže text na webu zaostává [V].
- **Licence:** AGPL-3.0 s výjimkou pro OpenSSL; autoři Inria a CNRS (2012–2023) [V]. Repozitář na GitHubu je zrcadlo `gitlab.com/vcast.vote/belenios` [V].
- **Jazyk a nasazení:** OCaml (soubory opam a dune); kompilace ze zdroje podle `INSTALL.md`; Docker jen jako ukázka ("not meant for production"); dokumentace pro `systemd-nspawn` [V]. FAQ: Debian, 2 CPU, 4 GB RAM, 16 GB disk, nginx; limit 2 500 voličů na hlasování "podle poslední aktualizace FAQ" [V].
- **Role:** správce, autorita pověření, trustees, voliči. Server může zastat i autoritu pověření a trustee; vyšší bezpečnost vyžaduje oddělené subjekty [V].
- **Oprávnění voličů:** seznam voličů (e-mail nebo login, volitelná váha). Volič dostane soukromý odkaz s pověřením. Režimy autority pověření: automatický (server generuje a posílá e-mailem, bez obnovy) a ruční (třetí strana generuje pověření a nahraje jen veřejné části) [V].
- **Ověřování voliče na serveru:** podle `doc/web.md` e-mail s jednorázovým kódem, CAS, OpenID Connect, "dummy" pro ladění; v "restricted mode" jen e-mail [V, mezipaměť 26. 11. 2026]. CHANGES: 3.2.0 přidala protokol "Belenios Connect", e-mailové přihlašovací odkazy a `/api/login`; 3.3.0 **odstranila heslové ověřování voličů** a přidala konfigurovatelný portál metod a atribut `allowed` u `<credentials-server>`; vývojová větev 4.0.0 přepíná OIDC na claim `sub` [V].
- **Napojení na vlastní identitu:** technicky přes OIDC/CAS nebo přes externí autoritu pověření (protokol dokumentován od 3.2.0). **Nepodařilo se ověřit**, že Bank iD nebo Identita občana funguje jako OIDC poskytovatel pro Belenios a zda předá stabilní identifikátor. Zkoušel jsem jen dokumentaci Belenios, ne dokumentaci poskytovatelů.
- **Odolnost proti nátlaku:** FAQ výslovně říká, že ji Belenios nemá. Pověření lze prodat, volič může být nucen prozradit náhodnost šifrování; opakované hlasování chrání jen omírně [V].
- **Kde se používá:** web uvádí "od vědeckých rad po sportovní spolky" a údaj o asi 200 hlasováních a 6 000 hlasech z poznámky k vydání 2017. Aktuální počet nebo jmenovité uživatele **nepodařilo se ověřit** [V jen pro tvrzení, že nejsou na webu].

**Helios:** repozitář `benadida/helios-server`, licence Apache-2.0, popis "end-to-end verifiable voting system"; odznaky Travis CI a Waffle.io (zastaralé služby). Datum posledního commitu a stav údržby **nepodařilo se ověřit** (stránka GitHubu je ukázala bez dat) [V].

**Vocdoni / DAVINCI:**
- `davinci-node` je hlavní implementace protokolu davinci.vote, licence **AGPL-3.0**, zkSNARK, verze v0.0.7 z 4. 5. 2026 (stránka sama upozorňuje na novější verzi) [V, pkg.go.dev].
- Specifikace (`spec.davinci.vote`, poslední aktualizace 19. 11. 2026): ZK rollup nad Ethereem nebo OP Stack. Odolnost proti nátlaku "neformální a podmíněná" (tiché přerandomizování uložených hlasů). **První zápis prozradí, že volič hlasoval.** Prover sekvenceru vidí soukromé vstupy dávky, takže soukromí závisí na tom, kdo prover provozuje. Modely sčítání lidu: statický, dynamický, na řetězci, a CSP (poskytovatel pověření; vydaná pověření nelze odvolat) [V]. Živé produkční nasazení specifikace výslovně nepotvrzuje [V].
- **Závěr:** pro město bez zkušeností s blockchainem příliš složité; sledovat.

**Decidim [V]:**
- Poslední vydání na RubyGems: **0.32.3 (23. 11. 2026)**, 0.32.2 (22. 10.), 0.32.1 (30. 7.), 0.32.0 (2. 7. 2026); řada 0.31 má 0.31.9 (23. 11. 2026). Hlavní větev je 0.33.0.dev. Licence **AGPL-3.0-or-later** (RubyGems i soubor `LICENSE-AGPLv3.txt`). Patička webu decidim.org uvádí CC BY-SA pro obsah webu, ne pro kód. Název a logo jsou registrovaná ochranná známka Asociace Decidim [V].
- **Oprava prvního kola:** modul voleb ve verzi **0.31.0 (20. 11. 2025) je nový "Elections component" a podle oznámení "nezahrnuje kryptografickou vrstvu"**. Pro silnější záruky odkazuje na komunitní modul s protokolem Vocdoni a slibuje je jednou sloučit [V]. Verze 0.32 přidala pole "Maximum choices", kontrolu sčítání lidu před zahájením a popisy otázek v kabince [V]. Starý modul s Bulletin Boardem je jiná věc; jeho dnešní stav **nepodařilo se ověřit**.
- 0.32 přinesla zapisovací API (vytvoření a úprava návrhů, debat, schůzek, hlasování o návrzích) [V].

### Alternativy
- **Nepoužít kryptografii:** prostá anketa se serverem jako důvěryhodnou stranou. Pro ankety, které nemají právní dopad, je to přijatelné, pokud je to uvedeno. [odvozeno]
- **Decidim Elections (0.31+):** bez kryptografie, ale s administrací, sčítáním lidu a kabinkou. Vhodné, pokud by platforma stála na Decidimu.
- **Vocdoni/DAVINCI:** viz výše.
- **Helios:** starší, Apache-2.0, údržba neověřena.

### Co chybí vůči návrhu
- Žádná z nalezených věcí nespojuje "jeden ověřený člověk, jeden hlas" s atributem "trvalý pobyt v Berouně". To je úloha autority pověření a závisí na dostupných atributech z kapitoly 3 (stále neověřeno).
- Privacy Pass dává token, ne hlasování. Urna, veřejný seznam a přepočet se musejí dopsat.
- Odolnost proti nátlaku neposkytuje Belenios ani nic jiného z ověřeného. Návrh zadavatele ji nepožaduje ("ankety, ne volby"), ale u participativního rozpočtu je to třeba přiznat veřejně.
- Čeština: rozhraní Belenios má překlady, jejich rozsah (zda je čeština) **nepodařilo se ověřit**.
- Limit 2 500 voličů na hlasování v FAQ platí pro veřejný server; pro Beroun (kolem 20 000 obyvatel) by se musel ověřit u vlastní instance [odvozeno].

### Rizika
- Belenios: vývoj po 3.1 už není pod dohledem akademických týmů [V]; hlavní větev 4.0.0 mění serializaci nekompatibilně [V]; OCaml je pro město těžko udržitelný bez dodavatele [odvozeno].
- Privacy Pass knihovny jsou 0.x a bez vydání na stránce GitHubu [V].
- Samotné slepé tokeny jsou tak silné, jak silné je ověření identity při vydání (kapitola 3).
- Právní stránka (zákon o místním referendu, pravidla hlasování obce) není předmětem rešerše.

### Zdroje
- RFC 9474, 9576, 9577, 9578, 9458 (`rfc-editor.org`, WebFetch; uloženo 23. 10. 2026 až 13. 12. 2026)
- https://github.com/cloudflare/privacypass-ts, https://github.com/cloudflare/blindrsa-ts, https://github.com/martinthomson/ohttp
- https://www.belenios.org, https://www.belenios.org/faq.html, https://github.com/glondu/belenios (soubory `doc/web.md`, `CHANGES.md`, `INSTALL.md`, `VERSION`), https://gitlab.com/vcast.vote/belenios/-/tags, https://tracker.debian.org/pkg/belenios/news/
- https://github.com/benadida/helios-server
- https://spec.davinci.vote/, https://pkg.go.dev/github.com/vocdoni/davinci-node
- https://decidim.org/blog/2025-11-20-new-version-0-31-0/, https://decidim.org/blog/2026-07-03-new-release-0-32/, https://rubygems.org/gems/decidim/versions, https://rubygems.org/gems/decidim-elections

---

## 9. Moderace a AI

### Doporučení pro demo
- Moderátor jako **labeler**: veřejný podepsaný štítek, obsah se nemění. První vrstva `omni-moderation-latest` (zdarma), druhá vrstva pravidla města v promptu nad běžným modelem. Nepouštět automatické skrytí; štítky jen zobrazovat.
- Asistent odpovídající z obsahu webu přes **Responses API s nástrojem file search** a citacemi. Pro hlas **Realtime API** nebo prohlížečové rozpoznávání řeči.

### Doporučení pro ostrý provoz
- Moderace: OpenAI moderation jako rychlý filtr plus **druhý nezávislý model** (gpt-oss-safeguard nebo Qwen3Guard, oba Apache-2.0), plus lidská kontrola a odvolání. Práh a štítky nastavit podle měření na českém vzorku, který město samo označí.
- Asistent: stejná architektura, ale s vlastním indexem (embedding a vektorové úložiště u dodavatele nebo vlastní), aby šlo dodavatele vyměnit.

### Stav

**OpenAI moderation [V, `developers.openai.com`, uloženo 12. 12. 2026]:**
- Model `omni-moderation-latest` (snapshot `omni-moderation-2024-09-26`), vstup text a obrázek, bez zvuku a videa. "The moderation endpoint is free to use." Obrázky do 20 MB.
- **Kategorie, jen text:** `harassment`, `harassment/threatening`, `hate`, `hate/threatening`, `illicit`, `illicit/violent`, `sexual/minors`. **Text i obrázek:** `self-harm`, `self-harm/intent`, `self-harm/instructions`, `sexual`, `violence`, `violence/graphic`.
- **Limity (Free):** 250 požadavků/min, 5 000/den, 10 000 tokenů/min. Vyšší úrovně: Build 500/min a 20 000 TPM; Launch 2 000/min a 250 000 TPM; Grow 5 000/min a 500 000 TPM.
- Stránka říká, že skóre jsou signály pro vlastní politiku, ne automatická rozhodnutí; hranice podle `category_scores` je třeba po upgradech modelu znovu kalibrovat. Není tu požadavek omezit použití na obsah z OpenAI API.
- **Jazyky:** příručka jazyky neuvádí. Oznámení (otestováno 40 jazyků, zlepšení u 98 % jazyků proti předchozímu modelu) **nejmenuje češtinu**. Jmenuje španělštinu, němčinu, italštinu, polštinu, vietnamštinu, portugalštinu, francouzštinu, čínštinu, indonéštinu a angličtinu jako jazyky, kde nový model překonal výkon starého modelu v angličtině. Tabulka po jazycích je graf, který se nenačetl. **Nepodařilo se ověřit, zda je čeština v grafu.**
- **Co se ví o češtině:** nic doložitelného z primárních zdrojů. Hledal jsem nezávislé benchmarky moderace pro češtinu; našel jsem PolygloToxicityPrompts, "Benchmarking LLM Guardrails in Handling Multilingual Toxicity" (arXiv 2410.22153), PL-Guard (polština). Zda obsahují češtinu, **nepodařilo se ověřit** (dokument arXiv 2410.22153 se nenačetl kvůli limitu).

**Otevřené modely:**

| Model | Velikost | Licence | Jazyky | Poznámka |
|---|---|---|---|---|
| Llama Guard 4 | 12B | **Llama 4 Community License** (účinnost 5. 4. 2025; vlastní, ne OSI), model je za přihlášením | Angličtina plus jazyky Llama Guard 3. Stránka jmenuje francouzštinu, němčinu, hindštinu, italštinu, portugalštinu, španělštinu a thajštinu. **Čeština není jmenována** | Kategorie S1 až S14 (včetně S7 Soukromí, S13 Volby); text a obrázky [V, Hugging Face, uloženo 11. 12. 2026]. Nástupce Llama Guard 4 jsem nehledal; **nepodařilo se ověřit, zda existuje** |
| gpt-oss-safeguard | 20B, 120B | **Apache-2.0** | Stránka jazyky neuvádí | Research preview z 29. 10. 2025. Pravidla se předávají při dotazu a model vrací závěr s odůvodněním. Je výpočetně náročný a na některých úlohách ho překonávají klasifikátory natrénované na desítkách tisíc vzorků [V, openai.com] |
| Qwen3Guard-Gen | 0.6B, 4B, 8B | **Apache-2.0** | "119 jazyků a dialektů", seznam na stránce není, češtinu nepotvrzuji | Tři úrovně (Safe, Controversial, Unsafe); kategorie včetně osobních údajů (PII), sebepoškozování a politicky citlivých témat [V, Hugging Face, uloženo 9. 12. 2026] |

**Vzor labeleru [V, `raw.githubusercontent.com`, hlavní větev atproto, 13. 12. 2026]:**
- Schéma `com.atproto.label.defs#label`: povinná pole `src` (DID autora štítku), `uri` (AT URI záznamu nebo účtu), `val` (krátký název štítku), `cts` (čas vytvoření); volitelná `ver`, `cid` (konkrétní verze), `neg` (negace přepíše dřívější štítek), `exp` (vypršení), `sig` (podpis dag-cbor kódovaného štítku).
- `com.atproto.label.subscribeLabels` je veřejný proud štítků a negací, "implemented by mod services".
- **Ozone** (`bluesky-social/ozone`, licence MIT/Apache-2.0 duálně) je webové rozhraní pro moderátory: reporty, zásahy, vytváření štítků. Nezávislé nasazení Ozone a jeho nároky **nepodařilo se ověřit** (README jsem jen přečetl).
- **Pro nás:** štítek s `exp` a `neg` a vlastní podpis se hodí přesně pro "AI vydá veřejný štítek, obsah nemaže, člověk může štítek odvolat". Vlastní lexikon hodnot (např. `spam`, `osobni-udaje`, `nevhodne`) lze definovat přes `labelValueDefinition` [V, soubor existuje].

**Asistent nad obsahem webu s OpenAI [V, `developers.openai.com`, uloženo 12.–13. 12. 2026]:**
- **File search** je hostovaný nástroj Responses API. Vytvoří se vektorové úložiště, nahrají se soubory přes Files API, nástroj `file_search` se přidá se `vector_store_ids`. Soubory do 512 MB, každý do 5 000 000 tokenů; formáty zahrnují `.pdf`, `.docx`, `.pptx`, `.md`, `.txt`, `.json`, `.html`. `max_num_results` 1 až 50.
- **Citace:** v odpovědi jsou anotace `file_citation` s `file_id`, `filename` a pozicí v textu. Výsledky vyhledávání se vrátí jen s `include: ["file_search_call.results"]`. Mapování `filename` na veřejnou adresu stránky si musí dopsat aplikace [odvozeno].
- **Ceny (stránka cen, uloženo 13. 12. 2026):** file search volání 2,50 USD za 1 000 volání; úložiště 0,10 USD za GB a den, 1 GB zdarma. Webové vyhledávání 10 USD za 1 000 volání.
- **Textové modely a ceny za 1 M tokenů (vstup / výstup / vstup z cache):** `gpt-6.3-astra` 8 / 40 / 0,40 USD; `gpt-6.2-sol` 2 / 10 / 0,10; `gpt-6.1-terra` 1 / 5 / 0,05; `gpt-6-luna` 0,10 / 0,50 / 0,01. Stránka neuvádí "mini" ani "nano" modely.
- **Orientační náklad (můj výpočet z těchto cen):** jedna otázka s 3 000 tokeny vstupu a 500 výstupu na `gpt-6-luna` stojí asi 0,0006 USD za tokeny a 0,0025 USD za volání file search, tedy asi 0,003 USD. 10 000 otázek měsíčně vychází na řádově 30 USD. Kvalita odpovědí modelu `gpt-6-luna` a češtiny **nepodařilo se ověřit**.
- **Embedding:** cenu `text-embedding-3-small` jsem zjišťoval, stránku modelu se nepodařilo načíst kvůli limitu. **Nepodařilo se ověřit.** Nutné jen pro vlastní index.

**Hlasové rozhraní [V]:**
- **Realtime API:** model `gpt-realtime-2.1`; WebRTC v prohlížeči, WebSocket na serveru; dočasné klíče přes `POST /v1/realtime/client_secrets`; Agents SDK s `RealtimeAgent`; podpora MCP. Příručka nemá prohlášení o jazycích. Ceny: `gpt-realtime-2.1` zvuk 32 / 64 USD za 1 M tokenů (vstup/výstup), cache 0,40; `gpt-realtime-2.1-mini` zvuk 10 / 20, cache 0,30; `gpt-live-1.1` 0,05 USD za minutu aktivní a 0,02 za minutu pohotovosti; `gpt-live-transcribe` 0,017 USD za minutu; `gpt-realtime-translate` 0,034 USD za minutu.
- **Přepis řeči:** `gpt-transcribe` je doporučený; `whisper-1`, `gpt-4o-transcribe`, `gpt-4o-mini-transcribe`, `gpt-4o-transcribe-diarize` jsou zastaralé a **končí 26. 2. 2027**. Soubory do 25 MB. Příručka češtinu nejmenuje a říká, že "přesnost se liší podle jazyka" (u Whisperu 98 jazyků). Soubor `tokenizer.py` otevřeného Whisperu obsahuje kód `cs` (čeština) [V, GitHub openai/whisper]. To dokazuje, že čeština je v seznamu jazyků Whisperu, ne kvalitu.
- **Syntéza řeči:** `gpt-4o-mini-tts` je na stránce modelu označen **Deprecated** (všechny snímky); cena 0,60 USD za 1 M tokenů textu a 12 USD za 1 M tokenů zvuku. Za co ji OpenAI nahrazuje, a zda umí česky, **nepodařilo se ověřit**.
- **Prohlížečové rozpoznávání řeči (Web Speech API):** podle `browser-compat-data` je `SpeechRecognition` v Chromu od 139, v Safari od 14.1 (stav předpony a iOS neověřen), ve Firefoxu pro Android není [V]. Podporu češtiny **nepodařilo se ověřit**.

### Alternativy
- Vlastní lokální klasifikátor s doladěním na českých datech (vyžaduje označený vzorek).
- Jen lidská moderace s AI jako nápovědou (nejbezpečnější pro začátek).
- Vlastní vyhledávač (pgvector, BM25) a model přes jakéhokoli poskytovatele, aby asistent nebyl vázaný na jednoho dodavatele.

### Co chybí vůči návrhu
- Český testovací soubor a měření přesnosti. Žádný zdroj tohle nenahradí.
- Kategorie moderace jsou obecné; chybí spam, inzerce, osobní údaje (Qwen3Guard má PII, OpenAI ne) [V].
- Zadavatelův kredit u OpenAI platí jen za použití OpenAI. Moderation je zdarma a nekončí o kredit.
- Dokumentace neřeší uložení dat u OpenAI (retence, zpracování v EU). **Nepodařilo se ověřit** (nečetl jsem podmínky zpracování dat).

### Rizika
- Čeština bez měření; falešné pozitivy u satiry a místního slangu [odvozeno].
- Model `omni-moderation-latest` se mění, hranice po upgradu přestanou sedět [V].
- Zastarávání modelů: přepisové a hlasové modely mají data ukončení (26. 2. 2027), TTS je zastaralé [V].
- Odesílání obsahu občanů třetí straně (GDPR) [odvozeno].

### Zdroje
- https://developers.openai.com/api/docs/guides/moderation, https://developers.openai.com/api/docs/models/omni-moderation-latest, https://openai.com/index/upgrading-the-moderation-api-with-our-new-multimodal-moderation-model/
- https://developers.openai.com/api/docs/pricing, https://developers.openai.com/api/docs/guides/tools-file-search, https://developers.openai.com/api/docs/guides/realtime, https://developers.openai.com/api/docs/guides/speech-to-text, https://developers.openai.com/api/docs/models/gpt-4o-mini-tts
- https://huggingface.co/meta-llama/Llama-Guard-4-12B, https://openai.com/index/introducing-gpt-oss-safeguard/, https://huggingface.co/Qwen/Qwen3Guard-Gen-4B
- https://github.com/bluesky-social/atproto (soubory `lexicons/com/atproto/label/*.json`), https://github.com/bluesky-social/ozone
- https://github.com/openai/whisper (`whisper/tokenizer.py`)

---

## 10. Nabíjení

### Doporučení pro demo
Zásuvka nebo relé s měřením, ovládané lokálně: malý řadič (ESP32 s ESPHome nebo Home Assistant) ověří podpis povolenky, sepne proud a čte kWh. Demo předvést s lampou nebo topidlem, **ne s autem**.

### Doporučení pro ostrý provoz
Wallbox s OCPP 1.6J nebo 2.0.1, připojený ke CSMS (**CitrineOS**; **SteVe** jen pro 1.6). Podepsanou povolenku řešit vrstvou vedle OCPP: CSMS ji ověří a pošle stanici příkaz ke spuštění. Pro lokální ověření bez serveru použít samostatný řadič se stykačem, ale ten leží mimo OCPP certifikaci [odvozeno].

### Stav

**OCPP [V, openchargealliance.org, uloženo 13. 12. 2026, pokud není uvedeno jinak]:**
- **1.6** vyšlo 2015, široce implementované. **2.0.1** vyšlo 2020; 3. vydání schváleno jako **IEC 63584 (2024)**. **2.1** vyšlo 2025: ISO 15118-20 a obousměrné nabíjení, řízení DER, lepší chytré nabíjení, transakce s pevnou cenou/energií/časem, obnova transakce po restartu, lokální výpočet ceny, platby (předplacené karty, terminál, dynamické QR kódy). **1.6 a 2.0.1 nejsou navzájem kompatibilní**; 2.1 staví na 2.0.1. Licenční podmínky stahování stránka neuvádí.
- **Zprávy pro vzdálené spuštění a měření** (potvrzeno názvy akcí v knihovně `mobilityhouse/ocpp` verze 2.2.0, MIT; knihovna implementuje 1.6 errata v4, 2.0.1 Edition 2 a errata Edition 3 a 2.1): 1.6 má `RemoteStartTransaction`, `StartTransaction`, `MeterValues`, `SendLocalList`, `GetLocalListVersion`, `SetChargingProfile`; 2.0.1 má `RequestStartTransaction`, `TransactionEvent`, `MeterValues`, `SendLocalList`. Výchozí měřená veličina je `Energy.Active.Import.Register` (kWh od začátku) [V, zdrojový kód]. Znění samotné specifikace OCPP jsem nečetl (je za stránkou stažení), takže podrobnosti chování (časování, offline režim) jsou **nepodařilo se ověřit**.

**CitrineOS (`citrineos/citrineos-core`) [V, `raw.githubusercontent.com`, 13. 12. 2026]:**
- Licence **Apache-2.0** (soubor `LICENSE` a README "Licensing"). Balíček `package.json` má verzi **2.1.0**. Pozor: to je verze softwaru, ne OCPP 2.1.
- README: TypeScript (Node.js, `ws`, Fastify), pnpm monorepo; stanice **OCPP 1.6 a 2.0.1**; RabbitMQ, PostgreSQL/PostGIS, Hasura (GraphQL), souborové úložiště lokální nebo S3/GCS; webové rozhraní operátora (Next.js). Logo certifikace OCPP 2.0.1 Core a Advanced Security je v README. README **OCPP 2.1 nezmiňuje**.
- Tisková zpráva LF Energy z prvního kola (1.6 od verze 1.6.0, duben 2025) je tím potvrzena jen nepřímo.

**SteVe (`steve-community/steve`) [V, README a `pom.xml`, 13. 12. 2026]:**
- Licence **GPL-3.0**. Podpora OCPP **1.2, 1.5, 1.6** (varianty S i J, včetně bezpečnostních rozšíření 1.6J). **OCPP 2.0.1 není.** Vývojová verze `3.16.0-SNAPSHOT`. Java.
- README: certifikaci OCPP 1.6 získal komerční backend Powerfill, který obsahuje SteVe; certifikát se výslovně nevztahuje na samotný SteVe [V].

**Home Assistant [V, `lbbrhzn/ocpp`, 13. 12. 2026]:**
- Integrace OCPP je **vlastní doplněk (HACS)**, ne jádro Home Assistantu. Verze 0.11.2, licence MIT, `iot_class: local_push`, požaduje `ocpp>=2.1.0`. README: OCPP 1.6J, 2.0.1 a 2.1 (experimentální). Home Assistant tu funguje jako CSMS (stanice se připojuje k němu) [V, z popisu a závislosti na Python balíčku OCPP; odvozeno].

**Měřicí zásuvky a relé:**
- **Shelly Gen2+ lokální API** [V, `shelly-api-docs.shelly.cloud`, uloženo 13. 12. 2026]: komponenta Switch, volání `GET http://<ip>/rpc/Switch.Set?id=0&on=true`, JSON odpovědi. Stav: `apower` (W), `voltage`, `current`, `freq`, `pf`, `aenergy.total` (Wh). Časovač: `auto_off`/`auto_off_delay`, `toggle_after`. Dokumentace **neuvádí přesnost měření**. Dokument sám říká, že jednotky `by_minute` jsou nekonzistentní, před použitím je ověřit.
- **Shelly Plug S MTR Gen3** [V, shelly.com, uloženo 11. 12. 2026]: **12 A, 230 V~, max. 2 500 W, "resistive loads only"**; měří napětí, proud, výkon a energii; zástrčka CEE 7/7 a zásuvka CEE 7/3; Wi-Fi a Bluetooth 4.2; MQTT, webhooky, skripty; CoAP ne. **Přesnost a trvalé zatížení stránka neuvádí.** O nabíjení auta stránka mlčí; příklady jsou trouba, topení, automatické vypnutí zapomenutého spotřebiče.
- **ESPHome** [V, `raw.githubusercontent.com`]: licence je **dvojí**: C++ (běhový kód) GPLv3, Python a zbytek MIT. Vývojová větev je `2027.1.0-dev`. Konkrétní čipy měření (CSE7766, HLW8012, PZEM, ADE7953) a jejich přesnost **nepodařilo se ověřit** (dokumentační repozitář `esphome-docs` jsem pod očekávanými cestami nenašel).
- **Úředně ověřená měřidla (MID):** nezjišťoval jsem. **Nepodařilo se ověřit**, jaké požadavky platí pro vyúčtování cizí energie v ČR.

**Proveditelnost lokálního ověření povolenky:**
- Ověření podpisu Ed25519 na ESP32 nebo ve skriptu zásuvky: **nepodařilo se ověřit z primárního zdroje** (nečetl jsem dokumentaci kryptografických knihoven pro ESP32 ani skriptovacího prostředí Shelly). Z návrhového hlediska jde o jednu operaci nad krátkou zprávou (povolenka: identita, čas od-do, limit kWh) a veřejný klíč majitele nebo města uložený v zařízení [odvozeno].
- OCPP lokální seznam autorizací se plní zprávou `SendLocalList`; je to seznam identifikátorů s příznaky, **bez podpisů** [odvozeno z názvu a použití zprávy; znění specifikace nečteno]. Podepsaná povolenka proto zůstane vrstvou nad OCPP.

### Alternativy
- Wallbox s vestavěným OCPP plus lokální "povolení po síti" přes CSMS (bez offline ověření).
- Chytrý stykač a měřič kWh na DIN lištu se standardním komunikačním rozhraním (Modbus/MQTT). Konkrétní produkt jsem neověřoval.
- Hotová platforma třetí strany; cenu a licence jsem neověřoval.

### Co chybí vůči návrhu
- **Žádný standard pro offline podepsanou povolenku**; ISO 15118 Plug&Charge je jiný model (certifikáty vozidla) a pro 2.1 stránka OCA jen uvádí podporu ISO 15118-20 [V].
- Přesnost měření a právní rámec kWh nejsou doloženy.
- Bezpečnost: kdo odpovídá za vadu domácí instalace a požár, není předmětem rešerše, ale musí být ve smlouvě a podmínkách [odvozeno].

### Rizika
- Zásuvky s limitem 12 A a "jen odporová zátěž" pro nabíjení auta nevhodné podle výrobce [V]; trvalý proud a nabíječka s elektronikou jsou jiná zátěž [odvozeno].
- OCPP 1.6 a 2.0.1 nejsou kompatibilní; volba jedné verze pro všechny wallboxy je zjednodušení, které nemusí vyjít [V].
- GPL-3.0 u SteVe a GPLv3 u C++ části ESPHome: používat jako samostatné programy, ne vkládat do kódu [odvozeno, kapitola 12].

### Zdroje
- https://openchargealliance.org/protocols/open-charge-point-protocol/
- https://github.com/mobilityhouse/ocpp (`README.rst`, `ocpp/v16/enums.py`, `ocpp/v201/enums.py`, `pyproject.toml`)
- https://github.com/citrineos/citrineos-core (`README.md`, `package.json`, `LICENSE`)
- https://github.com/steve-community/steve (`README.md`, `pom.xml`, `LICENSE.txt`)
- https://github.com/lbbrhzn/ocpp (`README.md`, `custom_components/ocpp/manifest.json`, `LICENSE`)
- https://shelly-api-docs.shelly.cloud/gen2/ComponentsAndServices/Switch, https://www.shelly.com/blogs/documentation/shelly-plug-s-mtr-gen3
- https://github.com/esphome/esphome (`LICENSE`, `esphome/const.py`)

---

## 11. Klient

### Doporučení pro demo
PWA (web) s QR kódem, otevřená z telefonu radního bez instalace. **Nespoléhat na push** u iPhonu; ukázat funkce, které fungují bez instalace. Před demem otestovat na přesně těch typech telefonů, které radní mají.

### Doporučení pro ostrý provoz
PWA jako hlavní klient; uživatelům iPhonu doporučit přidání na plochu (kvůli push a trvalosti dat). **MCP server** s dnešní specifikací 2026-07-28 pro cizí AI asistenty (čtení veřejných dat, zápis jen přes delegovaná oprávnění). Displej jako samostatná kiosková stránka.

### Stav

**iOS, Android a PWA [V]:**
- **Web Push na iOS/iPadOS:** od 16.4 **jen pro webové aplikace přidané na plochu** (Push API, Notifications API, Service Workers); Badging API dostane oprávnění automaticky spolu s povolením oznámení [V, webkit.org, uloženo 12. 12. 2026]. `browser-compat-data` to potvrzuje ("Notifications are supported in web apps saved to the home screen"). Firefox pro Android má `PushManager` od 48 [V].
- **Trvalost úložiště:**
  - Safari (záložka): po sedmi dnech používání Safari bez interakce s webem smaže veškeré skriptem zapisovatelné úložiště (IndexedDB, LocalStorage, registrace a cache service workeru). Aplikace přidané na plochu mají **vlastní počítadlo** dnů a WebKit nečeká smazání dat prvního řádu [V, WebKit, srpen 2020].
  - Safari 17 / iOS 17: kvóta až 60 % disku na původ pro prohlížeč a 15 % pro jiné aplikace; vyřazení po původu podle nejdéle nepoužitého; `StorageManager.persist()` se rozhoduje heuristikou, jedním z kritérií je otevření jako Home Screen web app [V, WebKit, "Updates to Storage Policy", uloženo 12. 12. 2026].
  - `StorageManager.persist()`: Chrome 55, Safari 15.2, Firefox 57 [V, browser-compat-data].
- **Kamera a QR:** `BarcodeDetector` je v Chromu pro Android od verze 83; v desktopovém Chromu jen na ChromeOS a macOS; **v Safari jen za příznakem (od 17), ve Firefoxu není** [V, browser-compat-data]. Pro iPhone proto musí QR číst JavaScriptová nebo WASM knihovna. Konkrétní knihovnu jsem neověřoval. **Nepodařilo se ověřit** podporu `getUserMedia` po verzích: data jsou jen odkazem na desktopovou verzi. Přímá podpora v iOS Safari je tedy předpoklad, který před demem otestovat.
- **Práce offline:** Service Worker a IndexedDB; `SyncManager` (Background Sync) **v Safari není** [V]. Offline fronta záznamů tedy nebude na iPhonu synchronizovat na pozadí.
- **Wake Lock (displej se nezhasne):** Chrome 84, Safari 16.4, **Safari na iOS 18.4** [V, browser-compat-data].
- **Fullscreen API:** Chrome 71; v iOS Safari od 16.4 **jen na iPadu, ne na iPhonu**, s překryvným tlačítkem, které nejde vypnout [V].

**iOS PWA v EU (rozhodnutí sporu z prvního kola):**
- **Apple, 15. 2. 2024** oznámil, že v iOS 17.4 v EU Home Screen web apps odebere. **1. 3. 2024** to vzal zpět: podle MacRumors, který cituje Apple, bude Apple "continue to offer the existing Home Screen web apps capability in the EU" a funkce se vrátí s iOS 17.4 začátkem března; web apps zůstávají postavené přímo na WebKitu [V-sek, MacRumors, uloženo 13. 12. 2026]. Stejný obrat hlásí GSMArena, iMore, Engadget, The Register a další (jen názvy ve výsledcích hledání, obsah nečten).
- **Primární zdroj dnes:** Apple na odkazované stránce `developer.apple.com/support/dma-and-apps-in-the-eu/` dnes (13. 12. 2026) o Home Screen web apps **nic neříká**. Stránka mluví o alternativních prohlížečových enginech, Web Distribution a smlouvě aktualizované 18. 8. 2026 s účinností od 1. 10. 2026 [V]. Původní prohlášení z března 2024 jsem v primárním zdroji tedy nenašel.
- **Rozhodnutí:** Tvrzení z prvního kola (článek MagicBell o odebrání standalone režimu a push v iOS 17.4) je **zastaralé**: reverzi potvrdilo několik nezávislých sekundárních zdrojů a citace Applu. Pro 12/2026 je rozumné předpokládat, že PWA na ploše v EU funguje. **Není to ověřeno primárním zdrojem pro současnou verzi iOS**, takže před demem otestovat na zařízení s evropským regionem.

**Model Context Protocol [V, `modelcontextprotocol/modelcontextprotocol`, hlavní větev, 13. 12. 2026]:**
- **Aktuální specifikace: 2026-07-28** (schéma `schema/2026-07-28`); předchozí 2025-11-25 a 2025-06-18; průběžný koncept se sbírá v `draft`.
- **Hlavní změny 2026-07-28 proti 2025-11-25:** odstraněny protokolové relace a hlavička `Mcp-Session-Id`; protokol je bezstavový, bez `initialize`; nová metoda `server/discover`; `subscriptions/listen` místo GET a `resources/subscribe`; odstraněno `ping`; úlohy přesunuty do rozšíření `io.modelcontextprotocol/tasks`; vzor "multi round-trip requests"; nové hlavičky `Mcp-Method`, `Mcp-Name`; povinná pole `ttlMs` a `cacheScope`.
- **Přenosy:** stdio a **Streamable HTTP** (každá zpráva je HTTP POST na jeden koncový bod, odpověď JSON nebo SSE proudem požadavku).
- **Autorizace:** nepovinná; pro HTTP založena na OAuth 2.1 (draft-ietf-oauth-v2-1-13), RFC 9728 (metadata chráněného zdroje), RFC 8414, RFC 8707, RFC 9207, Client ID Metadata Documents a OIDC Discovery [V].
- **Licence a správa:** přechod z MIT na **Apache-2.0** pro kód a specifikace, dokumentace CC-BY-4.0; projekt je "a Series of LF Projects, LLC" [V].
- **Kdo MCP podporuje:** OpenAI Responses API připojuje **vzdálené MCP servery** přes Streamable HTTP nebo HTTP/SSE; k odeslání dat je výchozí schválení (`require_approval`); platí se jen za tokeny, bez příplatku za volání; příručka neuvádí, kterou verzi specifikace podporuje (odkazuje na 2025-03-26). Realtime API podporuje "Tools and MCP" [V, OpenAI, 12. 12. 2026]. **Ostatní klienty (Claude, ChatGPT, Gemini, editory) nepodařilo se ověřit** z primárních zdrojů v tomto kole.
- **Praktický důsledek:** rychlý vývoj specifikace (ze 2025-11-25 na bezstavovou verzi) znamená, že server je třeba psát tak, aby zvládl více verzí; klienti nemusí 2026-07-28 ještě znát [odvozeno].

**Režim displeje/kiosku:** `Wake Lock` a Fullscreen viz výše. Samostatný režim "kiosk" prohlížeče Chrome, Android zamčená aplikace ani `display_override` v manifestu jsem **nepodařilo se ověřit** (soubor `html/manifest/display_override.json` v `browser-compat-data` neexistuje pod očekávanou cestou).

### Alternativy
- Nativní obal (Capacitor a podobně) kvůli push a přístupu k bezpečnému úložišti klíče. Konkrétní nástroj jsem neověřoval.
- Čistě serverově vykreslený web bez PWA pro displeje ve výkladech.
- Chatbot v messengerech: mimo rozsah.

### Co chybí vůči návrhu
- **Push na iPhonu bez instalace nefunguje** [V]; radní z demo QR kódu push nedostanou.
- Podpora češtiny pro hlasové rozhraní (rozpoznávání i syntéza) **nepodařilo se ověřit**.
- Podpisový klíč zařízení v PWA: viz kapitola 3 prvního kola.
- Zda cizí AI asistenti (mimo OpenAI) podporují MCP 2026-07-28, není ověřeno.

### Rizika
- Sedmidenní smazání dat v Safari (záložka) vs. aplikace na ploše [V]; uživatel, který nic nepřidá na plochu, může přijít o klíč a koncepty [odvozeno].
- Fullscreen na iPhonu nepodporovaný [V], kiosk na iPhonu proto nedoporučit.
- Změny MCP mezi verzemi [V].

### Zdroje
- https://webkit.org/blog/13966/web-push-for-web-apps-on-ios-and-ipados/, https://webkit.org/blog/14403/updates-to-storage-policy/, https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/
- https://github.com/mdn/browser-compat-data (soubory `api/PushManager.json`, `api/BarcodeDetector.json`, `api/StorageManager.json`, `api/WakeLock.json`, `api/SyncManager.json`, `api/SpeechRecognition.json`, `api/Element.json`)
- https://www.macrumors.com/2024/03/01/apple-walks-back-decision-to-disable-eu-web-apps/, https://developer.apple.com/support/dma-and-apps-in-the-eu/
- https://github.com/modelcontextprotocol/modelcontextprotocol (`docs/specification/2026-07-28/*`, `LICENSE`, `GOVERNANCE.md`)
- https://developers.openai.com/api/docs/guides/tools-connectors-mcp

---

## 12. Licence

### Doporučení pro demo
**AGPL-3.0-or-later** pro kód od prvního commitu, dokumentace a návrh pod CC BY-SA 4.0, datová schémata pod CC0 nebo Apache-2.0.

### Doporučení pro ostrý provoz
**Jedno doporučení: AGPL-3.0-or-later pro kód**, doplněné ochrannou známkou a veřejnými pravidly instance (viz níže). Zdůvodnění:
1. **Soulad s ekosystémem.** Z ověřených projektů, ze kterých chceme brát, jsou **AGPL**: Decidim (AGPL-3.0-or-later), CONSUL Democracy, Polis, FixMyStreet (mySociety), Belenios, Orion-LD, davinci-node [V]. Kód z nich lze do AGPL díla přenést bez přelicencování. Do EUPL-only díla by šel jen díky doložce o kompatibilitě, a to tak, že výsledek by se šířil pod AGPL.
2. **Síťová klauzule je ověřená a stručná.** §13 AGPL: kdo upraví program, musí všem uživatelům, kteří s ním komunikují přes síť, nabídnout odpovídající zdrojový kód [V, text].
3. **Rozšíření ve veřejném sektoru a právní prostředí.** EUPL-1.2 je rovnocenná varianta, pokud je rozhodující právní zakotvení v právu členského státu (čl. 15) a překlady textu. Neřeší ale vynucení transparentního provozu o nic lépe (viz níže).

### Stav: co vyžadují jednotlivé licence [V, text licencí z `spdx/license-list-data`, 13. 12. 2026]

**AGPL-3.0, oddíl 13:** "if you modify the Program, your modified version must prominently offer all users interacting with it remotely through a computer network (if your version supports such interaction) an opportunity to receive the Corresponding Source of your version by providing access to the Corresponding Source from a network server at no charge, through some standard or customary means." Zdroj musí zahrnovat zdroj případných součástí pod GPLv3. Druhý odstavec dovoluje spojení s dílem pod GPLv3 do jednoho díla; část pod AGPL zůstává pod AGPL, druhá část pod GPLv3.
- Povinnost vzniká **jen při úpravě**; neupravený provoz podle §13 nic nenabízí [V, text].
- Oddíl 5: celé dílo se musí šířit pod touto licencí (c); sdružení (aggregate) nezávislých děl licenci nepřenáší.
- Oddíl 7: lze doplnit omezené věci, mimo jiné požadovat zachování uvedení autorů (b), zakázat zkreslení původu a vyžadovat označení upravených verzí (c), **odmítnout práva k ochranným známkám** (e). **Jiné nepovolené dodatečné podmínky se považují za "further restrictions"** a lze je odstranit (oddíl 10). Etické nebo "transparentnostní" licenční dodatky tedy do AGPL přidat nelze [V].
- Oddíl 14: "or any later version" je volba příjemce [V].

**EUPL-1.2 [V]:**
- Definice "Distribution or Communication" zahrnuje "making available, online or offline, copies of the Work or providing access to its essential functionalities at the disposal of any other natural or legal person" (čl. 1). Čl. 2 uděluje právo "use the Work in any circumstance" a "communicate to the public".
- **Copyleft (čl. 5):** při šíření nebo zpřístupnění kopií původního díla či odvozených děl se tak děje za této licence nebo její pozdější verze; **zdroj musí být strojově čitelný nebo musí být uveden repozitář** po dobu, po kterou licencovaný šíří nebo zpřístupňuje dílo.
- Textově tedy EUPL tuto povinnost váže na "communication" včetně zpřístupnění funkcí po síti, ne jen na úpravu jako AGPL §13. **Jak to soudy vykládají, jsem nezjišťoval**; jde o čtení textu, ne o právní výklad [odvozeno].
- **Kompatibilita (čl. 5, příloha):** při šíření odvozeného díla založeného na EUPL díle i na díle pod kompatibilní licencí lze šířit pod kompatibilní licencí; seznam: GPL v2 a v3, **AGPL v3**, OSL 2.1 a 3.0, EPL 1.0, CeCILL 2.0 a 2.1, MPL 2, LGPL 2.1 a 3, CC BY-SA 3.0 (pro díla jiná než software), EUPL 1.1 a 1.2, LiLiQ-R a LiLiQ-R+. **Apache-2.0 a MIT v seznamu nejsou** (jsou permisivní, vložit je do díla lze, ale to je jiná otázka než přelicencování) [V pro seznam, odvozeno pro důsledek].
- **Právo (čl. 15):** rozhodné právo je právo členského státu, kde má licencovaný sídlo; jinak belgické. Pro českého licencovaného tedy české právo [V].
- **Ochranná známka (čl. 5 "Legal Protection"):** licence neuděluje právo používat obchodní jména a ochranné známky, kromě rozumného užití pro popis původu [V].

**Slučitelnost se závislostmi:**
- **Apache-2.0 do GPLv3:** ASF uvádí, že Apache-2.0 software lze zahrnout do projektů GPLv3, opačně ne; s GPLv2 Apache-2.0 slučitelné není [V, apache.org, uloženo 12. 12. 2026]. Stránka AGPL výslovně neuvádí. **AGPL-3.0 §13 odst. 2 dovoluje spojení s dílem pod GPLv3** [V], takže Apache-2.0 závislosti jsou v AGPL projektu použitelné [odvozeno; neověřeno z výslovného prohlášení ASF nebo FSF pro AGPL].
- **MIT a Apache-2.0 závislosti** (privacypass-ts, blindrsa-ts, OpenMLS, ohttp, CitrineOS) je možné používat; zachovat jejich oznámení o autorství [odvozeno].
- **SteVe (GPL-3.0), ESPHome C++ (GPLv3), Belenios (AGPL s výjimkou OpenSSL):** provozovat jako samostatné programy; vzájemná komunikace přes síť je "aggregate" [V pro oddíl 5, odvozeno pro aplikaci].
- **Llama Guard 4:** Llama 4 Community License je vlastní licence (není OSI, přístup za přihlášením). Používat jen jako volitelnou externí službu, ne jako součást distribuovaného kódu [V pro licenci, odvozeno pro doporučení].

**Dokumentace a schémata:**
- **CC BY-SA 4.0:** kompatibilní s **GPLv3 jen jednosměrně** (úpravy BY-SA 4.0 lze šířit pod GPLv3, ne naopak) [V, creativecommons.org, uloženo 13. 12. 2026]. Stránka AGPL nezmiňuje, takže **vztah CC BY-SA 4.0 k AGPL nepodařilo se ověřit**. EUPL-1.2 uvádí jen CC BY-SA **3.0** pro díla jiná než software [V].
- **Schémata a specifikace:** precedent: **MCP** má specifikaci a kód pod Apache-2.0 a dokumentaci pod CC-BY-4.0 [V]; **atproto** referenční implementace pod duální MIT/Apache-2.0 [V]. CC0 u schémat: nepodařilo se mi načíst stránku CC0 v tomto kole; doporučení CC0 nebo Apache-2.0 zůstává **z prvního kola**, ale licenční text CC0 jsem nečetl.

### Co licence vynutit nemůže (a co s tím)
- Nevynutí **transparentní provoz**: zveřejnění logů, dat, konfigurace, rozpočtů, pravidel moderace. AGPL §13 pokrývá jen zdrojový kód upravené verze [V, text]. Provozovatel, který kód neupravil, nemá povinnost nic nabídnout [V, text].
- Nevynutí, aby instance používala stejná veřejná pravidla; nevynutí otevřenost federace.
- Nepřidá se k ní etický nebo transparentnostní dodatek: §7 a §10 AGPL jej označují za "further restriction" [V]. Licence typu Commons Clause apod. by z projektu udělaly ne-open-source; zadavatel chce "otevřené standardy". Konkrétní "etické" licence jsem neověřoval (nepodařilo se ověřit).
- **Co použít místo licence [odvozeno z ověřených precedentů a licenčních textů]:**
  1. **Ochranná známka na název a logo** a veřejná **politika známky**: Decidim má registrovanou známku (patička decidim.org), X-Road používá ® (README) [V]. AGPL §7(e) a EUPL čl. 5 dovolují známku z licence vyjmout [V]. Podmínka užití názvu ("Beroun Platform" nebo podobně) může obsahovat požadavek na pravidla instance (veřejné logy, štítky moderace) a odznak shody.
  2. **Technické požadavky federace**: instance, která nepublikuje veřejný log, není kompatibilní s ostatními (viz kapitoly 1 a 5 prvního kola).
  3. **Veřejná pravidla instance** (řád moderace, zásady dat) jako povinná část nasazení s kontrolním seznamem; smluvní a institucionální vynucení, ne licenční.

### Alternativy
- **EUPL-1.2:** vhodná, pokud je prioritou čeština a evropský rámec; neumožňuje stejně snadné přenášení kódu z AGPL projektů a přes svůj text pokrývá "communication". Nutno rozhodnout podle toho, zda se bude brát kód z Decidimu/CONSULu [odvozeno].
- **GPL-3.0:** bez síťové klauzule [V, text AGPL §13 existuje právě proto].
- **Apache-2.0/MIT:** nevynucují nic; vhodné jen pro schémata a knihovny, které mají použít i proprietární klienti.

### Co chybí vůči návrhu
- Požadavek "každý, kdo řešení použije, jedná od počátku otevřeně a transparentně" nelze licencí splnit (viz výše).
- Právní posudek: žádný z licenčních výkladů v této kapitole není právní posouzení.

### Rizika
- Špatné použití: kdo kód nezmění, nic neodevzdá [V].
- Přidání etického dodatku znemožní kombinaci s AGPL projekty [V, §7 a §10].
- Rozdělení projektu do více repozitářů s různými licencemi (kód, schémata, dokumentace) vyžaduje jasnou mapu.

### Zdroje
- Texty licencí z https://github.com/spdx/license-list-data (`text/AGPL-3.0-or-later.txt`, `text/EUPL-1.2.txt`, `json/details/EUPL-1.2.json`), 13. 12. 2026
- https://www.apache.org/licenses/GPL-compatibility.html
- https://creativecommons.org/share-your-work/licensing-considerations/compatible-licenses/
- https://github.com/modelcontextprotocol/modelcontextprotocol (`LICENSE`), https://github.com/bluesky-social/atproto (`LICENSE.txt`)
- Licence jednotlivých projektů viz kapitola 13

---

## 13. Existující podobné projekty

Údaje o verzích jsou ze souborů hlavní větve přes `raw.githubusercontent.com` (13. 12. 2026), pokud není uvedeno jinak.

| Projekt | Verze / stav | Licence | Co převzít jako součást | Poučení |
|---|---|---|---|---|
| **Decidim** | 0.32.3 (23. 11. 2026); hlavní větev 0.33.0.dev | AGPL-3.0-or-later [V] | Moduly participativních procesů, návrhů, schůzek a nový modul voleb; zápisové API (0.32); komunita | Volební modul 0.31+ **bez kryptografie**; ochranná známka je registrovaná; náročná Ruby/Rails platforma. Verze Ruby 3.4 [V, RubyGems] |
| **CONSUL Democracy** | 2.6.1 (8. 10. 2026) | AGPL-3.0 (soubor `LICENSE-AGPLv3.txt` a odznak) | Participativní rozpočty, návrhy, hlasování o návrzích; vzniklo pro Madrid; ověřený "Digital Public Good" | Správa nadací; komunitní údržba; podobná zátěž jako Decidim [V] |
| **FixMyStreet Platform** | 6.0 (14. 11. 2024); v CHANGELOG je neuvolněné pokračování | AGPL-3.0-or-later, pokud soubor či adresář neříká jinak (soubor `LICENSE.txt`) [V] | Hlášení závad s mapou, přesměrování na správný úřad, **Open311**, e-mailová upozornění | Vzniklo 2007 pro britské úřady a "bylo okopírováno po celém světě"; nasazení se řídí dokumentací fixmystreet.org [V] |
| **Polis** (compdemocracy) | Aktivní větev `stable`; README zmiňuje PostgreSQL 13 až 17 | AGPL-3.0 | Shlukování názorů, konsenzuální deliberace; hlavní nasazení pol.is je zdarma pro neziskovky a vládu [V] | Je to nástroj pro hodnocení výroků, ne pro rozhodování; "Digital Public Good" [V] |
| **vTaiwan** | Zahájeno 2014; podle webu 28+ případů a 80 % vedlo k nějaké akci vlády; poslední aktualizace stránky prosinec 2023 [V, info.vtaiwan.tw] | Obsah CC0, návrh webu CC BY 3.0; licence softwaru neuvedena [V] | Čtyři fáze (návrh, názor, reflexe, legislativa), kombinace online a osobně, použití Polis | Japonský zdroj z roku 2025 tvrdí, že vTaiwan **již nemá vládní podporu** (jen název výsledku hledání, obsah nečten) [V-sek jen titulek] |
| **X-Road** (NIIS) | `develop`: 8.0.0-rc1; stabilní vydání **nepodařilo se ověřit** | MIT (zdroj v `src`), "zdarma, může nasadit každá organizace" [V, README] | Model výměny dat mezi úřady; Digital Public Good | Pro lehkou obecní platformu příliš velké; relevantní, pokud by město mělo čerpat data z registrů [odvozeno] |
| **FIWARE** (Orion-LD) | **1.14.0 (prosinec 2026)** [V, README] | **AGPL-3.0** | Datové modely, NGSI-LD API (ETSI), CEF context broker | Pro naši platformu spíše pro senzory a mobilitu; přidává závislost na MongoDB (neověřeno) |
| **Munipolis** (dříve Mobilní rozhlas) | Konec 2022: přes **2 700 měst a obcí**, 770 000 aktivních uživatelů, 51 mil. zpráv za rok 2022, 12 000 vyřešených hlášení; obrat přes 45 mil. Kč [V, Ekonomický deník, 11. 2. 2023]. **Novější údaje nepodařilo se ověřit.** | Komerční, převážně SaaS licence [V]; zdrojový kód neotevřený (neuvedeno) | Funkce: ověřené zprávy e-mailem, push a SMS, hlášení závad, zpětná vazba a spolurozhodování, přizpůsobitelné aplikace jako náhrada malých webů | Konkurence a konkrétní údaje o tom, co obce chtějí. Web munipolis.cz se nepodařilo načíst (robots.txt nedostupné) |
| **nebenan.de** | Přes **4,3 mil. uživatelů** (heise, bez data) [V] | Komerční; vlastnictví a neziskovost **nepodařilo se ověřit** | Ověření uživatelů po sousedství; lokální rozsah brání virálnímu šíření | Moderační tým plus technické systémy; politika jen s místní vazbou; zisk z reklamy, firemních profilů a placených nabídek [V] |
| **Komunitní aplikace nad atproto** | **Smoke Signal**: události a RSVP nad atproto, financováno komunitou přes Open Collective, využívá Lexicon Community struktury událostí [V, smokesignal.events/about]. Licenci a stav **nepodařilo se ověřit** | atproto reference: MIT/Apache-2.0 [V] | Vzor lexikonů pro události (společné schéma), štítky a labelery | Většina aplikací nad atproto je sociální síť; "místní komunita" není hotový produkt. Přehled článku TechCrunch (duben 2025) se nenačetl |

### Co chybí vůči návrhu
- Žádný z projektů nepokrývá celý návrh (hlasování, nabíjení, AI moderace, podepsané záznamy a otevřený protokol).
- Munipolis, nebenan.de: žádný otevřený zdroj, takže jen poučení.
- Stav a velikost komunit (počet nasazení Decidim a CONSUL) jsem neověřoval.

### Rizika
- Decidim a CONSUL jsou velké Rails monolity; převzít jen části je obtížné [odvozeno].
- Ochranné známky a nadace: používání názvů Decidim a CONSUL vyžaduje dohodu [V pro Decidim].
- Údaje o Munipolis jsou starší než tři roky.

### Zdroje
- https://github.com/decidim/decidim (`.decidim-version`, `lib/decidim/version.rb`, `LICENSE-AGPLv3.txt`), https://rubygems.org/gems/decidim
- https://github.com/consuldemocracy/consuldemocracy (`README.md`, `CHANGELOG.md`)
- https://github.com/mysociety/fixmystreet (`README.md`, `CHANGELOG.md`, `LICENSE.txt`)
- https://github.com/compdemocracy/polis (`README.md`, `LICENSE`), https://info.vtaiwan.tw/
- https://github.com/nordic-institute/X-Road (`README.md`, `gradle.properties`)
- https://github.com/FIWARE/context.Orion-LD (`README.md`, `LICENSE`)
- https://ekonomickydenik.cz/komunikacni-sit-propojujici-samospravy-s-obcany-munipolis-roste-ma-ji-kazde-druhe-vetsi-mesto-a-uziva-ji-uz-770-tisic-cechu/
- https://heise.de/-11272382
- https://smokesignal.events/about

---

## Co se oproti prvnímu kolu změnilo

**Opraveno nebo rozhodnuto:**
1. **Decidim:** první kolo uvádělo "modul voleb (Elections, Bulletin Board)". Verze 0.31 (20. 11. 2025) zavedla nový modul voleb **bez kryptografické vrstvy**; silnější záruky nabízí jen komunitní modul s Vocdoni. Aktuální verze je **0.32.3** (23. 11. 2026), licence **AGPL-3.0-or-later** (první kolo: "[P]").
2. **Belenios:** přibyla verze (**3.4.0**, 24. 11. 2026), nasazení (OCaml, kompilace ze zdroje, Docker jen ukázka), způsoby oprávnění voličů (e-mailový kód, CAS, OIDC; heslo odstraněno v 3.3.0), externí autorita pověření a výslovné přiznání, že **nemá odolnost proti nátlaku**. Web belenios.org je pozadu (uvádí 3.1).
3. **RFC:** doplněny úplné názvy a stavy. **RFC 9474 a 9576 jsou "Informational"**, 9577, 9578 a 9458 jsou Standards Track. RFC 9578 pro slepé RSA vyžaduje varianty Deterministic.
4. **Knihovny:** doplněny konkrétní verze a licence (`privacypass-ts` 0.9.0, `blindrsa-ts` 0.4.6, Rust `ohttp` 0.9.0). JS klient pro OHTTP nenalezen.
5. **PWA na iOS v EU:** spor rozhodnut. Tvrzení o odebrání v iOS 17.4 je **zastaralé**; Apple jej 1. 3. 2024 vzal zpět [V-sek]. Primární stránka Applu dnes téma nezmiňuje, takže test na zařízení zůstává nutný.
6. **CitrineOS:** licence **Apache-2.0** (dříve neuvedena), `package.json` 2.1.0, OCPP 1.6 a 2.0.1, OCPP 2.1 v README není. **SteVe:** GPL-3.0, jen OCPP 1.2 až 1.6, ne 2.0.1. **Home Assistant OCPP:** jen vlastní doplněk (HACS), v0.11.2, MIT.
7. **OpenAI moderace:** doplněny kategorie, limity (Free 250 požadavků/min a 5 000/den), příznak "zdarma". Čeština stále není doložena ani vyvrácena. Dodány tři otevřené alternativy a jejich licence (Llama Guard 4 má vlastní, ne OSI licenci).
8. **Ceny OpenAI:** přidány aktuální názvy modelů (`gpt-6-luna` až `gpt-6.3-astra`, `gpt-realtime-2.1`, `gpt-live-1.1`), ceny file search a realtime. **Zastarávání:** starší přepisové modely končí 26. 2. 2027, `gpt-4o-mini-tts` je zastaralý.
9. **MCP:** aktuální specifikace je **2026-07-28** a je bezstavová (odstraněny relace, `initialize`); první kolo mělo jen "detaily neověřeny".
10. **Licence:** nyní podložené citacemi z textů AGPL-3.0 §13 a EUPL-1.2 (příloha kompatibilních licencí, čl. 15, čl. 5). Zjištěno: EUPL váže zdroj na "communication" a zahrnuje AGPL v3 v seznamu kompatibilních licencí; Apache-2.0 a MIT v něm nejsou. CC BY-SA 4.0 je kompatibilní s GPLv3 jen jednosměrně.
11. **Oprava k Shelly:** první kolo navrhovalo zásuvku s měřením jako demo. Plug S MTR Gen3 má 12 A a "resistive loads only"; pro auto nevhodné podle výrobce.
12. **Podobné projekty:** doplněny verze a licence (CONSUL 2.6.1, FixMyStreet 6.0, Orion-LD 1.14.0, X-Road MIT) a údaje o Munipolis (2 700 obcí na konci 2022) a nebenan.de (4,3 mil. uživatelů).

**Potvrzeno beze změny:** Belenios je AGPL-3.0 (Inria a CNRS); OpenAI omni-moderation je zdarma; push na iOS vyžaduje plochu; licence nevynutí transparentní provoz.

---

## Stále neověřeno

**Hlasování**
- Existence udržovaného JavaScriptového klienta pro Oblivious HTTP (zkoušel jsem několik jmen repozitářů přes raw GitHub, všechny 404).
- Zda lze Bank iD nebo Identitu občana použít jako OIDC poskytovatele pro Belenios (četl jsem jen dokumentaci Belenios).
- Počet nasazení a jmenovité uživatele Belenios; rozsah českého překladu rozhraní; chování instance Belenios pro ~20 000 voličů (FAQ uvádí limit 2 500 voličů na hlasování k datu poslední aktualizace FAQ).
- Stav údržby Helios (stránka GitHubu bez dat commitů).
- Stav starého modulu Decidim Bulletin Board po verzi 0.31.
- Stránky na rfc-editor.org šly jen přes WebFetch; hlavní zdroje RFC (datatracker) jsem nečetl.

**Moderace a AI**
- Kvalita češtiny u `omni-moderation-latest` (graf po jazycích se nenačetl), Llama Guard 4, gpt-oss-safeguard i Qwen3Guard. Nezávislé české benchmarky nenalezeny; zda PL-Guard, PolygloToxicityPrompts nebo arXiv 2410.22153 češtinu obsahují, nezjištěno.
- Nástupce Llama Guard 4.
- Cena `text-embedding-3-small` (limit WebFetch); cena a model náhrady za zastaralý TTS; jazyky TTS a Realtime včetně češtiny.
- Retence dat a zpracování v EU u OpenAI.
- Podpora češtiny ve Web Speech API.
- Nezávislé nasazení Ozone.

**Nabíjení**
- Přesnost měření u Shelly zásuvek; přesnost a čipy komponent ESPHome (repozitář `esphome-docs` pod očekávanými cestami nenalezen).
- Text specifikace OCPP 1.6 a 2.0.1 (offline autorizace, časování, MeterValues); licenční podmínky specifikace.
- Ověření Ed25519 na ESP32 a v skriptech Shelly.
- Právní rámec měřidel (MID) a vyúčtování cizí energie v ČR.
- Aktuální stabilní vydání SteVe (`pom.xml` je `3.16.0-SNAPSHOT`).

**Klient**
- Primární zdroj Applu pro Home Screen web apps v EU k 12/2026 (stránka Applu o tom nic neříká); chování iOS v EU na zařízení.
- Podpora `getUserMedia` po verzích (data BCD jsou jen odkaz na desktop); konkrétní knihovna pro čtení QR na iPhonu.
- Podpora MCP v klientech jiných než OpenAI; verze MCP, kterou OpenAI podporuje.
- Režim kiosku (Android, Chrome), `display_override`.
- Podpora češtiny v rozpoznávání a syntéze řeči.

**Licence**
- Právní výklad EUPL "communication" bez zpřístupnění zdroje u neupraveného provozu; judikatura.
- Vztah CC BY-SA 4.0 k AGPL-3.0; licenční text CC0; slučitelnost Apache-2.0 s AGPL-3.0 z výslovného prohlášení FSF nebo ASF.
- Existence a podmínky "etických" licenčních dodatků (nehledal jsem).

**Podobné projekty**
- Stabilní vydání X-Road; MongoDB u Orion-LD; počet nasazení Decidim a CONSUL.
- Aktuální údaje Munipolis (po roce 2022); vlastnictví nebo neziskovost nebenan.de.
- Licence a stav Smoke Signal; seznam dalších komunitních aplikací nad atproto (stránka TechCrunch nešla načíst).
- Aktuální stav vTaiwan (poslední aktualizace stránky 12/2023; japonský zdroj o zrušení vládní podpory se nenačetl).

**Omezení tohoto kola**
- Zablokované hostitele (rfc-editor.org přes curl, api.github.com, c2sp.org, glasklarteknik.se, sigsum.org, www.dia.gov.cz a další) jsem nezkoušel obcházet.
- Limit WebFetch (100 za hodinu sdíleně) několikrát znemožnil stažení; proto jsou některé body označené jako nepodařilo se ověřit.

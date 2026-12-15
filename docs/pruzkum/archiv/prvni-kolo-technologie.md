# Ověření technologií pro otevřenou městskou platformu (Beroun)

> **Pozor: toto je první kolo.** Kapitoly byly ve druhém kole přepracovány a platí novější znění: kapitoly 3 a 4 v [identita a klíče](../technologie-identita-a-klice.md), kapitoly 1, 2, 5, 6 a 7 v [protokol a jádro](../technologie-protokol-a-jadro.md), kapitoly 8 až 13 v [služby a licence](../technologie-sluzby-a-licence.md). Kde se texty liší, platí druhé kolo.

**Datum ověření:** 13. 12. 2026

**Jak číst značky u tvrzení o stavu:**
- **[V]** = ověřeno při této rešerši z uvedeného zdroje (stav ke dni ověření; část zdrojů byla čtena přes mezipaměť nástroje, datum čtení je v poznámkách).
- **[P]** = z paměti autora rešerše / obecně známé; dnes se nepodařilo znovu ověřit. Před rozhodnutím ověřit.
- **neověřeno** = nepodařilo se potvrdit nebo vyvrátit.

Část webů (např. GitHub repozitáře, stránky specifikací) byla čtena strojovým shrnutím stránky, ne celým textem; u klíčových čísel proto před rozhodnutím doporučuji kontrolu ve zdroji.

---

## Shrnutí pro netechnika

1. Nepotřebujeme vymýšlet vlastní protokol. Pro veřejné podepsané záznamy je nejblíže hotovým standardům **AT Protocol** (technika pod Bluesky); jeho přínos je v identitách, podepsaných záznamech, štítcích moderace a skládaných kanálech obsahu.
2. Ani AT Protocol ale nepokrývá všechno: neumí šifrované soukromé zprávy (jeho nová funkce „Spaces“ jen omezuje přístup a nešifruje, a je zatím v alfě), nezná expiraci záznamů a nepočítá s podpisem každého záznamu klíčem konkrétního telefonu. Tyto mezery bude třeba vyplnit dalšími standardy, ne vlastním protokolem.
3. Soukromé a skupinové zprávy mají standard **MLS (RFC 9420)** s dobrými knihovnami; skupina typu „odbor úřadu“ se jím modelovat dá.
4. Přihlášení bez hesla (passkeys) se pro podepisování libovolných záznamů zatím nehodí; pro demo stačí klíč uložený v prohlížeči, pro ostrý provoz je potřeba počkat na podporu nebo použít jiný postup.
5. Evropská digitální peněženka v Česku nebude hotová dřív než na přelomu 2026/2027, spíše později; pro ověření „trvalý pobyt v Berouně“ je nejrealističtější Identita občana / Bank iD s ruční nebo úřední kontrolou, a to je třeba prověřit u poskytovatelů.
6. Neměnný veřejný log (transparentní log) a fyzické mazání záznamů jsou v přímém rozporu; řešení je logovat jen otisky a mazat obsah uložený vedle.
7. Tajné hlasování radíme nestavět od nuly: pro vážná hlasování použít hotový systém (Belenios), pro drobné ankety standardní slepé tokeny.
8. Moderace češtiny přes OpenAI moderation je zdarma a použitelná jako první filtr, kvalita pro češtinu ale není veřejně doložena a je třeba ji změřit na vlastních vzorcích.
9. Web/PWA je rozumná hlavní cesta, ale na iPhonu má omezení (push jen po instalaci na plochu, krátká životnost uložených dat).
10. Doporučená licence kódu je AGPL-3.0-or-later (alternativně EUPL-1.2), dokumentace CC BY-SA 4.0; žádná licence nevynutí transparentní provoz, jen zveřejnění zdrojů úprav.

---

## Souhrnná tabulka

| Téma | Doporučení pro demo (nejjednodušší) | Doporučení pro ostrý provoz | Zralost | Hlavní riziko |
|---|---|---|---|---|
| 1. Protokol záznamů | AT Protocol: referenční PDS v Dockeru + vlastní lexikony; identita did:web | AT Protocol, did:web/did:plc, podpis záznamu zařízením jako pole v lexikonu; statický export CAR; Nostr jako záložní varianta | AT Protocol veřejná část zralá, soukromá data alfa | Soukromá data a expirace nejsou v protokolu; nutnost vlastního lexikonu pro podpis zařízením |
| 2. Šifrované zprávy | MLS přes OpenMLS (WASM) nebo mls-rs; bez PQ | MLS (RFC 9420) + sada s ML-KEM, až bude RFC | RFC hotový; PQ návrh (draft-06) | Prohlížečová podpora knihoven, správa členství instituce |
| 3. Identita a potvrzení | Klíč v IndexedDB (non-extractable WebCrypto Ed25519/ECDSA), potvrzení ručně podepsaná městem | Identita občana / Bank iD pro ověření; SD-JWT VC; EUDI peněženka až bude | Střední; EUDI v ČR nedostupné | Passkeys neumí podepisovat libovolná data; dostupnost atributu bydliště |
| 4. Kořenový klíč | m z n klasické podpisy (např. minisign/Ed25519 či ECDSA na YubiKey), pověření 90 dní jako podepsaný soubor | TUF styl (role, prahy, expirace) s m z n; FROST jen pokud hardware umožní | TUF zralé; FROST RFC 9591 bez nativní podpory YubiKey | Složitost obřadu výměny držitelů |
| 5. Transparentní log | Statický log ve formátu tlog-tiles (Tessera/POSIX nebo vlastní generátor) bez svědků | Tessera + svědci dle C2SP; log jen otisků | Tessera GA | Soulad mazání a neměnnosti |
| 6. Úložiště | Jedno S3 kompatibilní + obyčejné HTTP | 2 ze 3 (S3, Storj, HTTP) přes OpenDAL; studená kopie s object lock | Zralé | Konzistence zápisu do 2 ze 3 si musíme napsat |
| 7. Výpočet | Plánovaná úloha v kontejneru | OCI kontejner na libovolném „scale to zero“ poskytovateli | Zralé | Minutová frekvence nepodporována některými plánovači |
| 8. Hlasování | Přeskočit nebo předvést s Privacy Pass tokeny | Belenios pro formální hlasování; slepé tokeny pro ankety | Belenios zralé; Privacy Pass RFC | Vazba „jeden člověk jeden hlas“ na ověření identity |
| 9. Moderace | OpenAI moderation (omni-moderation) jako labeler | Labeler (Ozone styl) + OpenAI + otevřený model, lidská kontrola | Střední | Kvalita češtiny neověřena |
| 10. Nabíjení | Chytrá zásuvka/ESPHome + Home Assistant, lokální ověření podpisu | OCPP 1.6 (případně 2.0.1) s CitrineOS/SteVe + vrstva povolenek | OCPP zralé; povolenka vlastní | OCPP nemá podepsané povolenky |
| 11. Klient | PWA, QR přes kameru | PWA + volitelný nativní obal; MCP server | Střední | iOS omezení push, úložiště |
| 12. Licence | AGPL-3.0-or-later, CC BY-SA 4.0 | Totéž; zvážit EUPL-1.2 | Hotové | Licence nevynutí transparentní provoz |
| 13. Podobné projekty | Čerpat z Decidim, FixMyStreet, Polis | Totéž | — | Rozsah |

---

## 1. Protokol pro veřejné podepsané záznamy a přenositelný hosting

### Doporučení
Postavit na **AT Protocolu** (atproto): DID identita, repozitář podepsaných záznamů, vlastní lexikony (schémata) pro příspěvek, nabídku, odznak a hlášení, labelery pro moderaci a feed generátory pro skládání kanálů podle receptu. Pro demo použít referenční PDS a identitu **did:web** na doméně města (nezávislá na Bluesky infrastruktuře); pro ostrý provoz zvážit did:plc po prozkoumání nezávislého PLC directory. **Nostr** je nejlepší alternativa, pokud se ukáže, že nám vadí těžká serverová část atprotu. Obojí **nepokrývá** expiraci, podpis záznamu klíčem zařízení nezávislým na klíči repozitáře a šifrované skupiny; to je třeba řešit rozšířeními nad standardy (lexikon, MLS), ne novým protokolem.

### Stav
- **Spaces (soukromá/omezená data v atprotu):** Alfa zahájena 20. 8. 2026. Jde o řízení přístupu, **nikoli o šifrování**; data se čtou z PDS a nejsou šifrovaná. Oficiální text výslovně: „THIS IS ALPHA SOFTWARE DO NOT USE IT IN PRODUCTION“; protokol, SDK i schéma se budou měnit. [V] https://atproto.com/blog/atproto-spaces-alpha. Titulky zpráv z 1. 12. 2026 mluví o veřejné betě Spaces (https://simonwillison.net/2026/dec/1/at-protocol-spaces), podrobnosti bety jsem neověřil.
- **Standardizace v IETF:** Pracovní skupina ATP založena (schválena koncem března 2026). Rozsah: struktura veřejného repozitáře (MST), synchronizace (firehose), AT URI, požadavky na rozlišování identifikátorů (PLC, did:web). **Mimo rozsah:** neveřejná data, aplikační schémata, lexikony a štítkování/moderace. [V] https://atproto.com/blog/kicking-off-the-atp-working-group. Jednání: IETF 126 (Vídeň, červenec 2026) mělo zasedání ATP [V] https://datatracker.ietf.org/doc/minutes-126-atp-202607231430/ (obsah zápisu nečten). Výsledné RFC zatím žádné (neověřeno, nenalezeno).
- **did:plc:** Vzniká nezávislá organizace pro PLC adresář (blog: https://atproto.com/blog/plc-directory-org [V] existence stránky; titulek agregátoru uvádí švýcarský spolek, detail neověřen). Jarní roadmapa: WebSocket stream, replika, odstranění neplatných operací [V] https://atproto.com/blog/2026-spring-roadmap.
- **E2EE zprávy:** Nejsou součástí protokolu. Existují komunitní/komerční řešení: **Germ Network** staví E2EE zprávy nad atprotem s MLS (2025) [V jen titulky] https://techcrunch.com/2025/07/30/germ-brings-end-to-end-encrypted-messages-to-bluesky; titulek The Register z 20. 11. 2026 uvádí Android verzi (https://theregister.com/security/2026/11/20/germ-network-infects-android-but-in-a-good-way/5311186; obsah nečten). Přenositelnost účtu mezi PDS (migrace) a labelery/Ozone jsou v provozu [P]; dnešní stav Ozone/migrací jsem nečetl.
- **Feed generátory, labelery:** Princip (labeler s vlastním klíčem vydává podepsané štítky, klient/AppView je aplikuje; feed generátor je služba vracející seznam URI) [P]; v jarní roadmapě jen zmínka o příkladech v Go SDK [V] https://atproto.com/blog/2026-spring-roadmap.

### Alternativy (stručně vůči požadavkům)
- **Nostr:** Událost je malý podepsaný JSON, klíč = identita. Relevantní NIPy ve stavu [V] https://github.com/nostr-protocol/nips: NIP-40 (expirace; relaye ji *mohou* respektovat, nic nezaručuje fyzické smazání), NIP-09 (žádost o smazání), NIP-17 + NIP-44 + NIP-59 (soukromé DM, gift wrap), NIP-29 (skupiny řízené relayem, bez E2EE), NIP-32 (štítky, kind 1985), NIP-42 (autentizace u relaye), **NIP-B7 Blossom** (media; NIP-96 zastaralý). **NIP-26 (delegace podpisu) je označen jako nedoporučený** a náhrada není uvedena; tím chybí delegace město→provozovatel a rotace klíče (klíč je identita). **NIP-EE (MLS) je nahrazen protokolem Marmot** (kindy 443, 444, 445, 10051). Plus: events jsou přirozeně soubory, relaye lze nahradit statickými indexy. Minus: žádná rotace identity, žádná zavedená delegace.
- **ActivityPub:** serverově orientovaný (inbox/outbox), podpis HTTP požadavků, ne objektů; přenositelnost identity slabá (návrhy FEP pro objektové podpisy a portabilitu existují [P], neověřeno). Nevhodné pro statické úložiště.
- **Matrix:** serverový, E2EE přes Olm/Megolm (vodozemac), ne MLS [P]; neověřil jsem stav případné migrace na MLS (hledání nedalo přímou odpověď). Pro skupinové chaty použitelné, pro veřejné podepsané záznamy ne.
- **Solid:** pody se serverem a ACL; bez podpisů záznamů a bez našeho modelu mazání [P].
- **Local-first:** **Iroh 1.0** vydán 15. 6. 2026, stabilní drát a API, jazyky Rust, Python, Node.js, Swift, Kotlin [V] https://iroh.computer/blog/v1 (licence neověřena); **Willow** (Meadowcap capabilities a mazání prefixem jsou přesně náš vzor) – implementace `iroh-willow` označena jako experimentální [P] (stránka docs.rs nalezena, obsah nečten); **p2panda** (vydáno p2panda-net 0.6.x) [V jen existence]. Doporučení: sledovat, nestavět na nich pro ostrý provoz.

### Vyhodnocení proti požadavkům

| Požadavek | atproto | Nostr |
|---|---|---|
| Mazání a expirace | Smazání záznamu = nový commit; **expirace není v protokolu** (řešit polem `expiresAt` v lexikonu + úloha, která mazá) | NIP-40 + NIP-09, závisí na relayi |
| Běh nad statickými soubory | getRepo vrací CAR soubor, tedy exportovatelné jako statický soubor [P]; zápis vyžaduje PDS | Událost = soubor; zápis přes relay nebo vlastní zapisovač |
| Výpočet na vyžádání | AppView/feed generátor lze nahradit úlohou, která generuje statické indexy; neověřeno v praxi | Totéž |
| Rotace klíčů | did:plc/did:web: rotační klíče, podpisový klíč měnitelný [P] | Není (klíč = identita) |
| Delegace město→provozovatel | Provozovatel PDS/labelers mají vlastní DID; pověření na 90 dní není nativní (UCAN/vlastní lexikon) | NIP-26 nedoporučen |
| Štítky moderace | Nativní (labelery) [P] | NIP-32 |
| Šifrované příspěvky dětí | Spaces nešifrují; nutné MLS/vlastní šifrování obsahu v záznamu | NIP-44/59, Marmot |

### Co chybí
1. **Podpis každého záznamu klíčem zařízení** a ne klíčem repozitáře: v atprotu je commit podepsán podpisovým klíčem účtu (u PDS spravovaným PDS) [P]. Lze doplnit pole `sig` a `deviceKey` do lexikonu s řetězcem pověření zařízení → identita. Je to rozšíření na úrovni schématu.
2. **Expirace a fyzické smazání** s ponechaným otiskem.
3. **Šifrované soukromé zprávy** (kapitola 2).
4. **Delegace** pověření města provozovateli (kapitola 4).
5. **Čtení bez běžícího serveru**: nutno prověřit prototypem (statický export CAR + indexy).

### Rizika
Spaces v alfě; IETF rozsah vylučuje labelery a soukromá data (nebudou standardizovány v IETF brzy); závislost na rozhodnutích Bluesky PBC; PLC adresář historicky centralizovaný.

### Zdroje
- https://atproto.com/blog/atproto-spaces-alpha
- https://atproto.com/blog/kicking-off-the-atp-working-group
- https://atproto.com/blog/2026-spring-roadmap
- https://atproto.com/blog/plc-directory-org
- https://datatracker.ietf.org/wg/atproto/about/
- https://github.com/nostr-protocol/nips
- https://iroh.computer/blog/v1

---

## 2. Šifrované skupinové zprávy

### Doporučení
**MLS (RFC 9420)**. Pro prohlížeč/TypeScript: **OpenMLS** přeložený do WASM (je tam `js` feature a adresář `openmls-wasm`) nebo **mls-rs** (AWS; existenci a stav stránky jsem dnes nemohl načíst, neověřeno). Instituci modelovat jako MLS skupinu, kde odebrání člena = Remove commit + Update path (nový epoch klíče). Postkvantové sady zatím jen jako návrh; pro demo klasická sada.

### Stav
- **RFC 9420** (MLS) je standard [P]; architektura RFC 9750 [P].
- **PQ sady:** draft-ietf-mls-pq-ciphersuites-06 (21. 7. 2026), pracovní dokument MLS WG, **není RFC**; hybridní ML-KEM-768+X25519/P-256, čisté ML-KEM a sady s ML-DSA. Hybridní sady mají PQ důvěrnost, ale klasickou autentizaci. [V] https://www.ietf.org/archive/id/draft-ietf-mls-pq-ciphersuites-06.html (stránka má vnitřní nesrovnalosti).
- **OpenMLS:** licence MIT; příznaky `js` (WASM), `libcrux-provider`, `sqlite-provider`; CI WASM jen buduje, ale **netestuje**; všechny uvedené sady klasické; adopce v produkci na stránce neuvedena. [V] https://github.com/openmls/openmls (čteno 19. 9. 2026 z mezipaměti). Verzi neověřeno.
- **Produkční nasazení:** MLS používají Google Messages (RCS), Wire, Cisco Webex, Discord (DAVE pro A/V) [P]; neověřeno dnes. Germ Network: MLS nad atprotem (viz kap. 1).
- **Skrytí metadat:** MLS skryje obsah, ne kdo komu; ochrana metadat vyžaduje další vrstvu (sealed sender, Oblivious HTTP, mixování) [P].
- **Sdílení historie novým členům:** MLS záměrně dává *forward secrecy*: nový člen nedekóduje minulé zprávy. Chceme-li historii, musí ji existující člen znovu zašifrovat/poslat (nebo držet archivní klíč skupiny); to je volba produktu a oslabuje forward secrecy [P].
- **Alternativy:** libsignal (Signal Protocol, párová ratcheta, skupiny se sender keys, bez přirozeného ukládání do veřejného úložiště) [P]; Matrix vodozemac (Megolm) [P].

### Instituce jako MLS skupina
Ano: členství = listy stromu; přidání/odebrání = commit. Omezení: (a) všichni členové musí být online pro commit nebo musí to dělat správce (admin z klientů); (b) velké instituce (stovky členů) fungují, výkon O(log n); (c) rotace při odebrání zajišťuje post-compromise security, ale odebraný člen si ponechá starou historii, kterou již viděl; (d) skupina vyžaduje Delivery Service (tady: statické úložiště šifrovaných commitů a welcome zpráv, což je kompatibilní s požadavkem „šifrovaný text může ležet ve veřejném úložišti“, ale pořadí commitů musí někdo serializovat; to je mezera, kterou nutno vyřešit kompaktním sekvenčním logem).

### Co chybí
Zralý TypeScript klient (WASM obálka je použitelná, ale ne zárukou); serializace commitů bez serveru; PQ sady až po RFC.

### Zdroje
- https://github.com/openmls/openmls
- https://www.ietf.org/archive/id/draft-ietf-mls-pq-ciphersuites-06.html
- https://techcrunch.com/2025/07/30/germ-brings-end-to-end-encrypted-messages-to-bluesky

---

## 3. Identita a potvrzení

### Doporučení
Pro demo: **klíč zařízení generovaný WebCrypto jako non-extractable**, uložený v IndexedDB; potvrzení (občan, bydlící, návštěvník) jako podepsané záznamy města/ověřovatele. Pro ostrý provoz: formát potvrzení **SD-JWT VC** (selective disclosure), vydavatelem je město nebo ověřovatel, a identifikace uživatele přes **Identitu občana / Bank iD** (OIDC) s postupným připojením EUDI peněženky.

### Podpisový klíč v zařízení
- **WebCrypto non-extractable klíče:** ECDSA P-256 podporován všude; **Ed25519** ve WebCrypto je v moderních prohlížečích dostupné (stav k 12/2026 neověřen) [P]. Klíč nelze exportovat, ale **lze jej smazat** (vymazání dat webu) a nemá hardwarovou záruku, pokud to prohlížeč nezajistí.
- **Passkeys/WebAuthn:** podepisují *výzvu* (challenge) a authenticatorData v definovaném tvaru, nikoli libovolná data. **WebAuthn Level 3 je W3C Recommendation od 25. 8. 2026** a obsahuje **PRF extension** [V] https://www.w3.org/TR/WebAuthn-3. **Rozšíření pro podepisování libovolných dat** jsem v načteném textu neviděl (text jsem nedočetl; neověřeno, zda existuje). Obejít to lze tak, že hash záznamu se použije jako challenge: assertion pak potvrzuje záznam, ale ověřovatel musí umět rekonstruovat clientDataJSON a authenticatorData; je to nestandardní formát podpisu, a tedy v rozporu s požadavkem na standardy (viz „Rozpory“).
- **PRF:** umožňuje odvodit tajemství z passkey a z něj v prohlížeči derivovat podpisový klíč; podpora PRF v Safari a ve správcích hesel byla nejednotná [V jen diskuse] https://developer.apple.com/forums/thread/733413 (současný stav neověřen).
- **Mobil:** nativní Secure Enclave / Android Keystore přes nativní aplikaci; PWA k nim přístup nemá [P].

### Formáty potvrzení
- **DID** metody: did:web (jednoduché), did:plc (atproto), did:key (anonymní z klíče zařízení, vhodné pro vznik identity bez registrace) [P].
- **W3C Verifiable Credentials 2.0**, **SD-JWT VC** (IETF), **BBS** (nepodepsáno standardem k datu; neověřeno).
- **Který formát**: EUDI architektura počítá s SD-JWT VC a mdoc (ISO 18013-5/-7) [P]. Doporučení: SD-JWT VC.

### Stav českých řešení
- **EUDI Wallet v ČR (Valetka):** Zdroje se liší. Expats.cz (oznámení 24. 11.): spuštění **do konce 2027** [V] https://www.expats.cz/czech-news/article/the-eu-s-digital-wallet-is-coming-to-czechia-in-2027-what-residents-need-to-know; Biometric Update (únor 2026): plná produkce **začátkem 2027**, cíl DIA konec 2026, tendr vyhrál konsorcium vedené Wultra [V] https://www.biometricupdate.com/202602/czechias-eudi-wallet-to-go-live-in-early-2027. **Rozpor mezi zdroji; neověřeno u DIA.** Aplikace eDoklady má být nahrazena peněženkou.
- **Bank iD:** 5,1 mil. uživatelů v 2025, ověření identity i věku 18+ [V] https://bankid.cz/files/Bank-iD_Souhrn-za-rok-2025_Factsheet.pdf. **Neověřeno**, zda a v jakém rozsahu je poskytován atribut adresy trvalého pobytu pro soukromé aplikace (v podkladech uvedeno jen „osobní údaje“).
- **Identita občana / NIA:** přihlašování k službám veřejné správy; údaje o adrese pro soukromé aplikace nejsou ověřeny.
- **MojeID:** neověřeno.

### Rozlišení tří stavů

| Stav | Co lze technicky doložit | Poznámka |
|---|---|---|
| Trvalý pobyt v Berouně | Atribut adresy z registru obyvatel přes NIA/Bank iD (pokud poskytovatel předá) nebo úředně vydané potvrzení městem | Nutné ověřit rozsah atributů |
| Bydlí v Berouně bez trvalého pobytu | Nelze z registrů; dolože čestným prohlášením + ověřením u města (např. kód zaslaný poštou, potvrzení zaměstnavatele/školy, ručně podepsané úřadem) | Slabší záruka, označit jinou úrovní |
| Návštěvník | Anonymní identita z klíče zařízení | Bez potvrzení |

### Co chybí
Podpis libovolných dat passkeys; ověřená dostupnost atributu adresy; schéma potvrzení v ČR (pravidla EUDI pro neveřejné ověřovatele – neověřeno).

### Zdroje
https://www.w3.org/TR/WebAuthn-3 · https://www.expats.cz/czech-news/article/the-eu-s-digital-wallet-is-coming-to-czechia-in-2027-what-residents-need-to-know · https://www.biometricupdate.com/202602/czechias-eudi-wallet-to-go-live-in-early-2027 · https://bankid.cz/files/Bank-iD_Souhrn-za-rok-2025_Factsheet.pdf

---

## 4. Kořenový klíč a delegace

### Doporučení
Použít **model TUF** (The Update Framework: role root/targets/timestamp, prahy m z n, expirace metadat, postup rotace root) pro kořenové pověření a seznam provozovatelů; podpisy **m z n jako několik nezávislých běžných podpisů** (YubiKey: ECDSA P-256 nebo Ed25519 podle modelu), ne prahová kryptografie. Pověření provozovatele na 90 dní jako krátkodobý podepsaný dokument; odvolání = seznam odvolání ve veřejném logu a krátká platnost.

### Stav a úvahy
- **TUF**: zralý, CNCF graduated; specifikace podporuje prahy, expiraci, rotaci root [P].
- **Sigstore**: bezklíčové podepisování s krátkými certifikáty a transparentním logem (Rekor); koncept krátkodobých pověření odpovídá, ale závisí na OIDC identitách [P].
- **UCAN**: delegace schopností s řetězem podpisů, vhodný model pro „město → provozovatel“; stav specifikace neověřen [P].
- **FROST (RFC 9591)** je standard pro prahové Schnorr podpisy (dvě kola) [V] https://www.rfc-editor.org/rfc/rfc9591. **Nenašel jsem podporu v YubiKey**: tokeny typu YubiKey neimplementují FROST, částečné podpisy by počítal software mimo token, čímž se ztrácí hlavní výhoda („klíč nikdy neopustí token“). Prosté m z n s odděleným klíčem v každém tokenu je jednodušší a auditovatelné.
- **Výměna držitelů**: v TUF jde o nový root podepsaný starým prahem; je to standardní postup.

### Co chybí
Konkrétní implementace TUF pro neaplikační (nesoftwarové) metadata; verze s Ed25519 na YubiKey (PIV/OpenPGP/FIDO) je podle modelu různě podporována (neověřeno).

### Rizika
Procesní obřad (kde jsou tokeny, kdo je drží); nutnost záznamu v logu pro každou rotaci.

### Zdroje
https://www.rfc-editor.org/rfc/rfc9591 · TUF, Sigstore, UCAN: [P], zdroje neověřeny.

---

## 5. Transparentní log a svědci

### Doporučení
**Trillian Tessera** s formátem **tlog-tiles** (log jako statické soubory „dlaždice“), kontrolní body (checkpoints) podle C2SP a **svědci** podle protokolu C2SP tlog-witness. Do logu patří **jen otisky** záznamů a události správy (pověření, rotace), ne obsah.

### Stav
- **Tessera:** deklarována jako production ready / „generally available“; nativní ovladače pro GCP, AWS, POSIX; S3 kompatibilní úložiště lze použít přes AWS ovladač s lokální MySQL; tlog-tiles je hlavní cíl; podpora svědků (witness policy) hotová; migrace označena jako beta. [V] https://github.com/transparency-dev/tessera (čteno 30. 10. 2026 z mezipaměti; číslo verze neověřeno).
- **Sigsum** a knihovna **torchwood** (Filippo Valsorda) pro C2SP formáty [V jen existence výsledků hledání] https://pkg.go.dev/filippo.io/torchwood, https://github.com/C2SP/C2SP/blob/main/tlog-cosignature.md.
- **Certificate Transparency**: Tessera je následnice Trillianu a CT migruje na statické „Static CT API“ [P].

### Fyzické mazání vs. neměnný log
Merkleho strom nelze upravovat; log tedy musí obsahovat jen **otisk** (hash) záznamu a minimum metadat. Smazání obsahu v úložišti nechá log nedotčený: dokazuje „tento záznam existoval a byl tento“, ale nikoli obsah. **Riziko:** otisk krátkého nebo předvídatelného obsahu lze uhodnout; proto hash musí zahrnovat tajnou sůl (nonce), která se maže spolu s obsahem. [P, návrhová úvaha]

### Co chybí
Stejně jako u kap. 1 je nutná serializace přidávání záznamů (Tessera je navržena s jedním zapisovačem/ sekvenceri); oblast „log jako statické soubory bez serveru, který běží pořád“ vyžaduje, aby periodická úloha přijala dávku, sekvenovala a publikovala (kompatibilní s našim minutovým výpočtem).

### Zdroje
https://github.com/transparency-dev/tessera · https://github.com/C2SP/C2SP/blob/main/tlog-cosignature.md · https://pkg.go.dev/filippo.io/torchwood

---

## 6. Abstrakce úložiště

### Doporučení
Použít **OpenDAL** (Apache, jednotné API pro S3, HTTP, mnoho dalších) nebo vlastní tenkou vrstvu nad S3 API, zapisovat **do 2 ze 3** míst (např. S3 kompatibilní, Storj přes S3 gateway, statické HTTP/CDN), obsahově adresovat podle hashe (záznamy jsou neměnné, takže cache je triviální); studená kopie s **S3 Object Lock** (režim compliance) – pozor, **Object Lock je v přímém rozporu s fyzickým mazáním**, proto studená kopie smí obsahovat jen šifrovaný obsah, jehož klíč se po expiraci smaže (crypto-shredding).

### Stav a náklady
- **Storj:** zjednodušený ceník: **Standard 7 USD/TB/měsíc, Advanced 10 USD/TB, egress 7 USD/TB, minimální měsíční poplatek 5 USD**; poplatek za segment na stránce neuveden [V] https://storj.dev/dcs/pricing/simplified (čteno 12. 12. 2026). Existuje S3 kompatibilní brána [P].
- **OpenDAL:** [P], stav neověřen dnes.
- **Orientační náklad pro 20 000 lidí:** při odhadu desítek GB (neověřený předpoklad: textové záznamy, malé obrázky) jde o jednotky dolarů měsíčně v úložišti; dominantní bude minimální poplatek, ne objem. Odhad s obrázky (např. 1 TB) = cca 7 USD + egress podle provozu. Ceny jiných poskytovatelů neověřeny.

### Co chybí
Atomický zápis do 2 ze 3 a oprava rozpadu (reconciliation) je třeba napsat; knihovny to neřeší. Zámek proti smazání vs. expirace (viz výše).

### Zdroje
https://storj.dev/dcs/pricing/simplified

---

## 7. Výpočet na vyžádání nezávislý na poskytovateli

### Doporučení
Zabalit přepočet jako **OCI kontejner** (jedna běhová úloha: načti, sekvenuj, podepiš, zapiš, skonči), spouštěný plánovačem jakéhokoliv poskytovatele: „serverless containers“ (Cloud Run Jobs, AWS Fargate/ECS Scheduled, Fly Machines, Azure Container Apps Jobs) nebo Kubernetes CronJob / Knative [P, neověřeno dnes]. **WASM** jako runtime (Wasmtime/WASI) je přenositelný, ale síťový a souborový přístup je omezenější; pro první verzi kontejner.

### Pozor
Plánovače mají **minimální rozlišení**: např. GitHub Actions cron nejde pod 5 minut a není spolehlivý [P, neověřeno]; Kubernetes CronJob má rozlišení minuty. Minutový cyklus „krátká pronajatá úloha“ je tedy platný, ale je třeba počítat s náběhem kontejneru (sekundy) a se zpožděním.

### Co chybí
Reálné měření nákladů a latence; nic z kapitoly jsem dnes neověřil z primárního zdroje.

---

## 8. Tajné hlasování

### Doporučení
**Nestavět vlastní.** Pro vážná hlasování (rozpočty, referenda) použít **Belenios** (AGPL-3.0, vznik Inria/CNRS, role správce, autorita pověření, trustees; verifikovatelné) [V] https://github.com/glondu/belenios. Pro drobné ankety (jeden ověřený člověk = jeden hlas, bez silné nátlakové odolnosti) použít **Privacy Pass (RFC 9576–9578)** s **RSA slepými podpisy (RFC 9474)**: ověřený člověk dostane nezávisle vydaný token, který nelze spojit s identitou; více nezávislých vydavatelů (město, spolek) sníží důvěru v jednoho. **Oblivious HTTP (RFC 9458)** skryje IP adresu před vydavatelem.

### Stav
- Existence RFC 9576, 9578 [V] https://www.rfc-editor.org/rfc/rfc9578.html; RFC 9474 a 9458 [P, nevyhledáno zvlášť].
- **Belenios:** na stránce repozitáře není vidět verze ani produkční nasazení [V] (neověřeno).
- **Helios:** [P] starší, akademický. **Vocdoni (DAVINCI)**: blockchain/ZK přístup [V jen existence] https://ethereum.org/apps/davinci/; podrobnosti neověřeny. **Decidim** má modul voleb (Elections, Bulletin Board) [V] verze 0.32 přidala „census check“ https://decidim.org/blog/2026-07-03-new-release-0-32/.

### Co chybí
Slepé tokeny samy nezaručují, že hlas je tajný a přepočitatelný: je třeba ještě schránka na hlasy (urna) a veřejný seznam. Nátlaku/prodeji hlasů se nebrání žádné z nich bez přehlasování. Vazba tokenu na „jeden člověk“ je jen tak silná, jak silné je ověření identity (kap. 3).

### Zdroje
https://github.com/glondu/belenios · https://www.rfc-editor.org/rfc/rfc9578.html · https://ethereum.org/apps/davinci/ · https://decidim.org/blog/2026-07-03-new-release-0-32/

---

## 9. AI moderace češtiny

### Doporučení
Moderační agent jako **labeler** (vzor atproto: veřejný podepsaný štítek, obsah se nemění). První vrstva: **OpenAI Moderation API (omni-moderation-latest)**, zdarma; druhá vrstva: otevřený model (Llama Guard 4 nebo podobný) pro kontrolu a nezávislost; lidská kontrola odvolání.

### Stav
- OpenAI omni-moderation: **zdarma** pro vývojáře, vícejazyčný test 40 jazyků, zlepšení o 42 % oproti předchozímu; **čeština v textu oznámení není jmenována** [V] https://openai.com/index/upgrading-the-moderation-api-with-our-new-multimodal-moderation-model/. Kvalita pro češtinu **neověřena**; je nutné změřit na vlastní sadě.
- Llama Guard 4 12B dostupný přes poskytovatele (OpenRouter, NVIDIA) [V jen existence] https://openrouter.ai/meta-llama/llama-guard-4-12b; **podpora češtiny není v načtených zdrojích doložena**. Existují vícejazyčné benchmarky (PolyGuard 17 jazyků, CultureGuard) https://arxiv.org/pdf/2504.04377 [V jen existence].
- Kategorie OpenAI jsou obecné (násilí, sebepoškozování, sexuální obsah, nelegální); chybí kategorie specifické pro městskou komunitu (spam, inzerce, osobní údaje) → vlastní pravidla/prompt.

### Co chybí
Český testovací soubor; schéma štítků (vlastní lexikon); práh a odvolání; nezávislost na jednom dodavateli (kredit u OpenAI řeší ekonomiku, ne závislost).

---

## 10. Nabíjení

### Doporučení
Demo: **chytrá zásuvka s měřením** (např. s ESPHome/Tasmota) připojená k Home Assistantu nebo přímo k vlastní malé logice, která lokálně ověří podpis povolenky (Ed25519) a zapne proud. Ostrý provoz: wallbox s **OCPP 1.6** (nejrozšířenější) připojený ke CSMS **CitrineOS** nebo **SteVe**; podepsanou povolenku řešit vrstvou mimo OCPP.

### Stav
- **CitrineOS** (LF Energy): OCPP 2.0.1, od verze 1.6.0 (duben 2025) také OCPP 1.6; modulární, GraphQL, S3 kompatibilní MinIO; licence na stránce neuvedena [V] https://www.linuxfoundation.org/press/lf-energy-citrineos-expands-support-to-ocpp-1.6-enhancing-ev-charging-network-management. Aktuálnější verzi (2026) jsem neověřil.
- **SteVe** (OCPP 1.x, Java): [P], dnešní stav neověřen.
- **Home Assistant** integrace OCPP existuje [P, neověřeno dnes].

### Lokální ověření povolenky
OCPP identifikuje uživatele tagem (idTag/idToken) a lokální seznam autorizací (Local Authorization List) umožňuje ověření bez serveru, ale **neumí ověřit kryptografický podpis**; povolenka proto buď (a) předem převedena na jednorázový idTag zapsaný do wallboxu přes CSMS, nebo (b) ověřována v samostatném řadiči (ESP32/Home Assistant), který ovládá stykač. Možnost (b) je technicky snadná (ověření Ed25519), ale **není** součástí OCPP a nezíská se certifikace. Měření kWh: zásuvky s měřením mají omezenou přesnost a nejsou úředně ověřená měřidla (MID) [P].

### Co chybí
Standard pro offline podepsanou povolenku (ISO 15118 plug&charge je jiný model: certifikáty vozidla); neověřeno.

---

## 11. Klient

### Doporučení
**PWA** jako hlavní klient, QR přes `getUserMedia`/BarcodeDetector s knihovnou jako rezervou; Service Worker + IndexedDB pro offline; **MCP server** (Model Context Protocol) jako vstup pro AI asistenty; displej = jednoduchá „kiosk“ stránka čtoucí statické indexy.

### Stav iOS/Android
- iOS: web push od iOS 16.4 vyžaduje PWA přidanou na plochu a ruční instalaci; nelze Background Sync; úložiště skriptů se může po 7 dnech nepoužívání smazat; kamera funguje s oprávněním [V] https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide (aktualizováno 20. 3. 2026).
- **EU:** Článek uvádí, že v iOS 17.4 Apple v EU odebral standalone režim PWA a push. Titulek GSMArena však uvádí, že Apple ustoupil a PWA v EU po všem neodstraní (březen 2024) [V jen titulek] https://www.gsmarena.com/apple_backtracks_wont_remove_progressive_web_apps_in_the_eu_after_all-news-61836.php. **Rozpor mezi zdroji; současný stav k 12/2026 neověřen** a je třeba otestovat na zařízení.
- Android/Chrome: push, instalace, background sync (Chrome) [P, neověřeno dnes].
- WebAuthn v PWA: L3 je Recommendation (kap. 3).

### Local-first
Knihovny jako Automerge, Yjs, Iroh (kap. 1) [P]; nepotřebujeme je v první verzi.

### Hlas a MCP
Hlas přes Web Speech API (podpora češtiny proměnlivá [P]); AI asistent přes MCP server nad veřejnými daty (čtení); psaní vyžaduje podpisový klíč uživatele, tedy delegaci. MCP detaily neověřeny dnes.

---

## 12. Licence

### Doporučení
**Kód: AGPL-3.0-or-later.** Dokumentace a návrh: **CC BY-SA 4.0**. Schémata/lexikony a specifikace formátů zvážit **CC0 nebo Apache-2.0**, aby jakýkoliv klient (i proprietární) mohl formát číst. **EUPL-1.2** je rovnocenná varianta, pokud je důležitá právní kompatibilita s evropským veřejným sektorem. [Licenční tvrzení jsou z paměti, text licencí jsem dnes znovu nečetl.]

### Porovnání
- **AGPL-3.0:** copyleft včetně síťového použití (§13: kdo upravenou verzi nabízí uživatelům po síti, musí jim nabídnout zdroj). Široce známá, Belenios a Decidim jsou AGPL (Belenios [V]; Decidim [P]).
- **EUPL-1.2:** copyleft, výslovně pokrývá poskytování jako službu, má seznam kompatibilních licencí (včetně AGPL-3.0, GPL-2/3, MPL) s možností přelicencování; text v 23 jazycích včetně češtiny [P].
- **GPL-3.0:** bez síťové klauzule; **MPL-2.0 / Apache-2.0 / MIT:** nevynucují nic.

### Co licence vynutí a co ne
Vynutí: zveřejnění zdrojového kódu upravených verzí těm, kdo je používají (včetně sítě), ponechání licence. **Nevynutí:** zveřejnění provozních dat, transparentní provoz, otevřené logy, dodržování etiky, zveřejnění *nezměněného* provozu, ochranu značky. Požadavek „každý, kdo řešení použije, jedná od počátku otevřeně“ je proto třeba řešit **technikou** (povinné veřejné logy a svědci jsou součástí protokolu, kdo je nenasadí, není kompatibilní s federací) a **značkou/ověřením shody** (trademark, „conformance badge“), ne licencí.

---

## 13. Existující podobné projekty

| Projekt | Co z něj brát | Stav (ověřeno?) |
|---|---|---|
| **Decidim** | Participativní procesy, návrhy, volby; API pro zápis | Verze 0.32 (červenec 2026), Rails 8.1, nový zápisový API; licence neověřena z tohoto zdroje [V] https://decidim.org/blog/2026-07-03-new-release-0-32/ |
| **CONSUL (Democracy)** | Participativní rozpočty | neověřeno |
| **FixMyStreet** | Hlášení závad včetně mapy a napojení na úřad (mySociety, AGPL) | [P] neověřeno dnes |
| **Munipolis** (Česko) | Komerční platforma pro města; poučení | neověřeno |
| **nebenan.de / Nextdoor** | Sousedské sítě; poučení o moderaci | neověřeno |
| **FIWARE** | Smart-city datové modely (NGSI-LD) | neověřeno |
| **X-Road** (Estonsko) | Model výměny dat mezi institucemi; není vhodný pro lehkou obecní platformu | neověřeno |
| **vTaiwan / Polis** | Konsenzuální deliberace, shlukování názorů | neověřeno |
| **Komunitní aplikace nad atproto/Nostr** | např. Germ (E2EE nad atprotem) [V jen titulky]; ostatní neověřeny | |

Poučení z literatury (obecné): úspěch závisí na provozním týmu a moderaci více než na technice [P].

---

## Rozpory s návrhem

1. **Fyzické mazání vs. neměnný log a zámek proti mazání.** Řešení: log jen s otisky solenými nonce; obsah v úložišti lze smazat; „studená kopie“ s Object Lock jen šifrovaná s klíčem, který se maže (crypto-shredding). Zbytková metadata (čas, velikost, autor) v logu zůstávají; je třeba je minimalizovat.
2. **Passkeys vs. podepisování libovolných záznamů.** WebAuthn podepisuje challenge v pevném formátu; úrovně standardu (L3 Recommendation) nenašly jsem obecný „sign“ [neověřeno úplně]. Řešení: demo na WebCrypto non-extractable klíči; ostrý provoz s passkey jen k autorizaci (odemknutí klíče přes PRF) nebo nativní aplikace s Secure Enclave/Keystore; případně formát podpisu „WebAuthn assertion jako důkaz“, což je nestandardní.
3. **atproto a podpis zařízením.** Commit repozitáře je podepsán klíčem účtu, ne klíčem zařízení. Řešení: podpis zařízení jako pole záznamu (rozšíření lexikonu).
4. **Expirace.** Žádný z protokolů (atproto, Nostr: jen soft NIP-40) ji neřeší jako záruku fyzického smazání; vynucuje ji naše úloha.
5. **Šifrované příspěvky dětí vs. „nic není soukromé“ a Spaces.** Spaces nešifrují; šifrovat musíme sami (MLS), a tím ztratíme moderaci AI nad obsahem (nelze moderovat, co nevidíme); nutné rozhodnutí o politice.
6. **Svědci a mazání:** svědci podepisují stav stromu, nikoli obsah, takže jsou kompatibilní, ale jakékoli „právo být zapomenut“ pro otisk není splněno; s nonce lze považovat za anonymizované [návrhová úvaha, právní stránku neřešíme].
7. **Nostr NIP-26 nedoporučen** a atproto bez nativní delegace: delegace město→provozovatel není ve standardech; nutné TUF/UCAN styl (rozšíření nad standardy, ne nový protokol).
8. **Standardizace atprotu v IETF vylučuje soukromá data a moderaci**, tedy dva stěžejní kusy našeho návrhu zůstanou bez standardizace.
9. **FROST vs. YubiKey:** prahové podpisy YubiKey nepodporuje; zvolit m z n běžných podpisů.
10. **MLS bez serveru:** potřebuje seřazení commitů; čistě statické úložiště to nezajistí bez minutové úlohy.
11. **Čas:** EUDI Wallet v ČR nebude v demu; ověření obyvatel předvádět simulovaně.
12. **Licence nevynutí transparentnost** provozu (kap. 12).

---

## Seznam neověřených bodů

- Aktuální stav Spaces po alfě (veřejná beta z 1. 12. 2026 jen z titulků).
- Obsah zápisu IETF 126 ATP; existence jakéhokoli RFC pro atproto.
- Švýcarský spolek pro PLC (jen titulek agregátoru).
- Přenositelnost účtu (migrace PDS), aktuální stav Ozone a feed generátorů.
- Zda atproto umožňuje podpis záznamu klíčem zařízení nativně (pravděpodobně ne, z paměti).
- Verze OpenMLS, stav mls-rs (stránka nedostupná), WASM bez testů; produkční uživatelé MLS.
- Podpora Ed25519 ve WebCrypto napříč prohlížeči k 12/2026; PRF v Safari; existence obecného podpisového rozšíření WebAuthn (text nedočten).
- EUDI v ČR: časový plán (konec 2026 / začátek 2027 / konec 2027, zdroje se liší) a seznam atributů, zda bude adresa.
- Bank iD, NIA/Identita občana, MojeID: dostupnost atributu trvalého pobytu pro nestátní aplikace.
- BBS standardizace; stav SD-JWT VC RFC.
- UCAN, Sigstore, TUF: celé z paměti.
- Podpora Ed25519/FROST na YubiKey.
- Verze Tessera; fungování bez cloudu (jen POSIX/AWS ovladače).
- OpenDAL, ceny jiných úložišť než Storj; poplatek za segment u Storj.
- Plánovače a jejich minimální interval (GitHub Actions, Cloud Run apod.).
- RFC 9474 a 9458 (jen z paměti); verze a produkční nasazení Belenios; Vocdoni.
- Kvalita češtiny u OpenAI moderation a Llama Guard.
- Licence CitrineOS, aktuální verze CitrineOS/SteVe, Home Assistant integrace OCPP.
- Stav PWA na iOS v EU k 12/2026 (zdroje se liší), push/Android.
- MCP a Web Speech detaily.
- Licence a stav Decidim, CONSUL, FixMyStreet, Munipolis, nebenan.de, FIWARE, X-Road, vTaiwan/Polis (kap. 13).
- Licenční texty AGPL/EUPL: z paměti.

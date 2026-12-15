# Kolo 2: Identita a potvrzení (kap. 3) a kořenový klíč a delegace (kap. 4)

**Datum ověření:** 13. 12. 2026. Navazuje na [archiv/prvni-kolo-technologie.md](archiv/prvni-kolo-technologie.md) (kolo 1).

**Značky:**
- **[V]** = ověřeno při tomto kole z uvedeného zdroje; u položky je odkaz a verze či datum. Poznámka "kopie z DD. MM." znamená, že nástroj vrátil uloženou kopii stránky načtenou v uvedený den (datum stahování kopie, ne datum vydání dokumentu).
- **[V-sek]** = ověřeno jen ze sekundárního zdroje (blog dodavatele, zpravodajství), primární zdroj se nepodařilo načíst. Použít opatrně.
- **[Z]** = závěr nebo doporučení autora rešerše odvozené z ověřených faktů; není to tvrzení zdroje.
- **nepodařilo se ověřit** = popsáno, co bylo zkoušeno.

**Omezení rešerše:** WebFetch vrací strojové shrnutí stránky, ne celý text; u dlouhých specifikací (WebAuthn L3, SD-JWT VC, VC 2.0, BBS) byla přečtena jen část (nástroj to hlásil). Navíc byl v průběhu rešerše vyčerpán sdílený limit stahování (100 za hodinu, sdílený s dalšími agenty), takže některé zamýšlené kontroly nebyly provedeny (výčet v oddíle "Stále neověřeno"). Přímé curl na weby proxy odmítla.

---

## 3. Identita a potvrzení

### Doporučení pro demo

1. **Klíč zařízení:** `crypto.subtle.generateKey({name:"Ed25519"}, false, ["sign","verify"])`, tedy non-extractable soukromý klíč uložený v IndexedDB; záložní větev ECDSA P-256 pro prohlížeče bez Ed25519. [Z] z ověřené podpory (níže).
2. **Anonymní identita:** `did:key` z veřejného klíče zařízení (bez registrace); pro demo stačí. [Z] (did:key nebyl v tomto kole čten ze specifikace.)
3. **Potvrzení** (občan / bydlící / návštěvník): podepsaný záznam města v SD-JWT VC nebo prostý JWS; pro demo ruční vydání městem. Ověření přes Bank iD nebo NIA jen simulovat.
4. **Uživatelům na iPhonu** v demu doporučit instalaci na plochu (viz životnost úložiště) a ukázat obnovu identity (nový klíč + znovu potvrzení).

### Doporučení pro ostrý provoz

1. **Klíč zařízení:** Pro webový klient zůstat u non-extractable WebCrypto klíče s podporou obnovy (nový klíč zařízení, potvrzení se vydá znovu). Passkey s PRF použít jen k odemknutí/odvození klíče, ne jako podpisový klíč záznamů (viz A). Počítat s tím, že klíč v prohlížeči není hardwarově chráněný a může zmizet.
2. **Formát potvrzení:** **SD-JWT (RFC 9901)** je hotový standard; **SD-JWT VC** je zatím jen Internet-Draft ve frontě RFC Editoru (viz C). Doporučení: použít SD-JWT VC, ale mít v návrhu verzi draftu a počítat s drobnou změnou po vydání RFC.
3. **Ověření trvalého pobytu:** Dvě reálné cesty: (a) **Bank iD** (provozovatel služby jako zákazník Bank iD, scope `profile.addresses`, cena 20 Kč za uživatele a rok u úrovně IDENTIFY; [V] viz B), (b) **NIA / Identita občana**, kde se na produkci smí připojit **obec** (jako orgán veřejné moci), ale soukromý provozovatel jen tehdy, když mu zákon ukládá ověřovat totožnost elektronicky ([V] viz B). Pro platformu s více nezávislými provozovateli je tedy realističtější, aby **město (nebo jeho organizace) fungovalo jako jediný vydavatel potvrzení "občan"** a provozovatelé potvrzení jen přijímali.
4. **EUDI peněženka:** plánovat jako pozdější zdroj atributů; podle DIA stažitelná **do konce roku 2027** (viz B). Do té doby nezávislá na ní.
5. **"Bydlí bez trvalého pobytu":** nelze strojově doložit z registrů dostupných těmto kanálům (viz B); zavést slabší úroveň potvrzení vydávanou městem po ručním ověření.

### Stav

#### A. Podpisový klíč v zařízení

| Téma | Zjištění | Zdroj |
|---|---|---|
| Ed25519 ve WebCrypto | **Podporováno:** Chrome 137, Edge 137, Firefox 129, Safari 17.0 (desktop i iOS 17.0). Starší verze nepodporují. | [V] caniuse "SubtleCrypto generateKey Ed25519" https://caniuse.com/mdn-api_subtlecrypto_generatekey_ed25519 (kopie z 13. 12. 2026; strana uvádí i řady vyšších verzí, které ignoruji) |
| Datum vydání | Firefox 129 srpen 2024, Chrome 137 květen 2025; Safari 17.0 bez data. Podíl uživatelů s podporou cca 79 % (srpen 2025); autoři čekají spolehlivost "kolem 2027". | [V] https://blog.ipfs.tech/2025-08-ed25519/ (kopie z 12. 12. 2026) |
| Non-extractable | `extractable=false` znamená, že **soukromý klíč** nelze exportovat (`exportKey`, `wrapKey`); veřejný klíč je vždy exportovatelný. | [V] MDN SubtleCrypto.generateKey https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/generateKey (kopie z 13. 12. 2026) |
| Ed25519 + non-extractable zvlášť v Safari/Firefoxu | Specificky pro Ed25519 neověřeno (MDN tabulka kompatibility nebyla v načteném textu). | nepodařilo se ověřit |
| Uložení CryptoKey v IndexedDB (structured clone) | Obecně známé, v tomto kole nečteno ze specifikace. | nepodařilo se ověřit |
| ECDSA P-256 | Podporováno, `generateKey()` jako celek je Baseline "Widely available" od ledna 2020. | [V] MDN (výše) |

**Passkeys / WebAuthn Level 3**
- **WebAuthn L3 je W3C Recommendation, 25. 8. 2026.** [V] https://www.w3.org/TR/webauthn-3/ (kopie z 13. 12. 2026).
- Obsah tabulky klientských rozšíření v § 10.1: `appid`, `appidExclude`, `credProps`, `prf`, `largeBlob`. **Rozšíření pro podpis libovolných dat v L3 není.** [V] tamtéž (jen z obsahu; text § 10.2 o rozšířeních autenticatoru nebyl načten).
- Standardní assertion tedy podepisuje `authenticatorData || SHA-256(clientDataJSON)`, kde challenge je zvolená vstupní hodnota; **lze podepsat hash záznamu jako challenge**, ale ověřovatel pak musí znát formát WebAuthn assertion (nestandardní pro SD-JWT/JWS). [Z] z definice assertion; obecný princip, v tomto kole nečteno slovo od slova.
- **Nové rozšíření pro surový podpis (previewSign):** Yubico ho uvádí jako early access. Podepisuje vstup bez obalení, takže podpis ověří cokoli, co čte ECDSA P-256; nutný **YubiKey firmware 5.8+**; algoritmus `ARKG_P256_ESP256` (ID -65539); "rozšíření, algoritmus ani ID nejsou finální, nepoužívat v produkci"; každý podpis vyžaduje dotek; o podpoře v prohlížečích stránka nic neříká. [V] https://developers.yubico.com/Passkeys/Passkey_concepts/Security_key_capabilities/Signing_Extension_Preview.html (kopie z 8. 12. 2026). Existuje také W3C Passkey Document Signing Community Group (jen existence ve výsledcích hledání; nečteno).
- **PRF** (`prf`): vrací pseudonáhodnou hodnotu odvozenou z credentialu pro vstup (salt); využití: odvodit symetrický klíč, který zná jen autenticator. `get()` vrací `prf.results.first/second`; při nepodpoře `prf: {}`. [V] MDN WebAuthn extensions https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API/WebAuthn_extensions (kopie z 10. 12. 2026). Pro hardwarové klíče PRF stojí na CTAP2 `hmac-secret`.
- **Podpora PRF [V-sek]** (blog Corbado, stav srpen 2026, upraveno 29. 9. 2026) https://www.corbado.com/blog/passkeys-prf-webauthn.md :
  - Safari na iOS/iPadOS a macOS 15+: **18+ s iCloud Keychain**; verze iOS 18.0 až 18.3 měly chyby při přenosu mezi zařízeními, opraveno v 18.4. **PRF z bezpečnostních klíčů v Safari až od 26.4**, a dvě otevřené chyby WebKitu (311099, 314934) postihují USB/NFC klíče a YubiKey Bio.
  - Chrome 132+ na macOS; Firefox 139 na macOS; Windows: Chrome/Edge 147+ a Firefox 148+ s únorovou aktualizací Windows 11 (KB5077181); Android Chrome/Edge bez uvedené verze, Firefox 149+.
  - Správci hesel: Apple Passwords a Google Password Manager PRF ano; Bitwarden rozdílně podle platformy; Dashlane a NordPass ne (stav srpen 2026).
  - Fórum Apple k PRF (https://developer.apple.com/forums/thread/733413, kopie z 21. 10. 2026) žádné oficiální prohlášení o verzi neobsahuje, jen uživatelské zprávy o iOS 18 (a o tom, že macOS 15.1.1 PRF nemělo).
  - Primární zdroj (poznámky k vydání WebKit/Safari) pro verzi PRF se **nepodařilo ověřit**.

**Životnost klíče v IndexedDB na iOS**
- Intelligent Tracking Prevention: **po 7 dnech používání Safari bez interakce s webem se smaže veškeré skriptem zapisovatelné úložiště** (IndexedDB, LocalStorage, SessionStorage, media keys, registrace service workerů a jejich cache). [V] https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/ (kopie z 12. 12. 2026) a https://webkit.org/tracking-prevention/ (stránka naposledy upravena 27. 4. 2023; kopie z 12. 12. 2026).
- **Webové aplikace přidané na plochu jsou vyňaty** (mají vlastní počítadlo dnů, jejich first-party doména se 7denní limit netýká). [V] tytéž dvě stránky. Stránka o ITP nezmiňuje iOS 17, 18 ani 26, takže změny po dubnu 2023 nejsou tímto zdrojem pokryty.
- **Storage policy Safari 17+ (iOS 17, macOS Sonoma):** kvóta původu až 60 % disku pro prohlížeče a 15 % pro ostatní aplikace; vyhazování dat po jednotlivých původech podle LRU při překročení kvóty, při tlaku na úložiště a "při dlouhé nečinnosti"; `navigator.storage.persist()` rozhoduje WebKit heuristikou, jednou z nich je otevření jako Home Screen web app. [V] https://webkit.org/blog/14403/updates-to-storage-policy/ (kopie z 12. 12. 2026).
- Tedy: klíč v prohlížečové záložce iOS Safari může zmizet po 7 dnech bez návštěvy; po instalaci na plochu je riziko nižší, ale **úložiště zůstává "best effort"** a uživatel jej může smazat. [Z]
- Zda `persist()` skutečně chrání před ITP, Apple oficiálně nepotvrzuje (diskuse na fóru Apple https://developer.apple.com/forums/thread/710157 uvádí jen zkušenosti uživatelů). nepodařilo se ověřit z primárního zdroje.

**Reálné vzory "klíč zařízení" ve webových aplikacích:** systematicky se nepodařilo ověřit (nebyl nalezen zdroj, který by je shrnoval). Ověřené jsou jen stavební kameny: (1) non-extractable WebCrypto klíč v IndexedDB, (2) klíč odvozený z passkey PRF, (3) previewSign (nezralé). Další vzory (DPoP vázaný na klíč v prohlížeči, nativní Secure Enclave/Keystore přes aplikaci) jsou obecně známé, nečteno.

#### B. České a evropské ověření identity

**Bank iD**
- Služby: **CONNECT, IDENTIFY, IDENTIFY PLUS, IDENTIFY AML, SIGN**. [V] Katalog služeb Bank iD, příloha č. 2, verze 11, účinná od 1. 7. 2026 https://bankid.cz/files/Bank-iD_SeP_Priloha-c.-2-katalog_v11.pdf (kopie).
- **Adresa:** scope `profile.addresses` (type, street, buildingapartment, streetnumber, evidencenumber, city, cityarea, zipcode, country, ruian_reference). Je v **čtyřech z pěti** služeb; která chybí, extrakce tabulky jasně neukázala (pravděpodobně SIGN) [V-částečně]. **Příznak "trvalý pobyt" není** samostatný; rozlišení nese `addresses.type`. Adresa trvalého pobytu se aktualizuje z informačních systémů veřejné správy, kontaktní adresa z vlastních systémů banky. [V] katalog v11 (poznámka pod čarou 5) a https://developer.bankid.cz/docs/high_level_overview (kopie z 13. 12. 2026). Konkrétní hodnoty pole `type` se nepodařilo ověřit.
- Další scopes: jméno, e-mail, telefon, datum narození, tituly, pohlaví, rodné číslo, místo narození, stav, doklad, právní status, bankovní účet, AML ověření. [V] katalog v11.
- **Věkové hranice:** CONNECT bez limitu; IDENTIFY a IDENTIFY PLUS jen nad 15 let; IDENTIFY AML nad 18 (poskytovatel může snížit na 15); SIGN nad 15. [V] katalog v11. Důsledek: **děti do 15 let nelze přes IDENTIFY ověřit adresu** [Z].
- **Ceník** (Příloha č. 5, verze 10, účinná od 1. 1. 2026, bez DPH) https://bankid.cz/files/Bank-iD_SeP_Priloha-c.-5-cenik.pdf (kopie z 8. 12. 2026): IDENTIFY **20 Kč** za koncového uživatele za rok; IDENTIFY PLUS **60 Kč**; IDENTIFY AML **140 Kč**; CONNECT **10 Kč** ročně nebo 0,49 Kč za jednorázové použití (hodnota uvedena v tabulce u SIGN); SIGN 5 Kč (k základní službě); **aktivace 30 000 Kč**, reaktivace 5 000 Kč; podpora 2 000 Kč/hod; SLA 15 000 Kč/měsíc; množstevní slevy od 5 mil. Kč fakturace. Poplatek za IDENTIFY se platí jednou při předání dat; aktualizace během předplatného jsou zdarma. Zda je adresa v CONNECT, ceník neuvádí.
- **Smluvní podmínky** (Příloha č. 1, verze 11, od 1. 1. 2026) https://bankid.cz/files/Bank-iD_SeP_Priloha-c.-1-smluvni-podminky.pdf : zákazník poskytuje službu **svému vlastnímu koncovému uživateli**, **nesmí služby integrovat do služeb jiných osob** ani je dále prodávat. [Z] Důsledek: model "jeden vydavatel potvrzení = město" lze obhájit, model "každý provozovatel si ověřuje sám přes svou smlouvu" ano, ale **model "město nabízí ověření jako službu ostatním provozovatelům přes svou smlouvu" je s podmínkami pravděpodobně v rozporu**; vyžaduje právní posouzení.
- Dostupnost scope `profile.addresses` pro soukromé (nebankovní) služby z hlediska právního titulu: katalog ani podmínky omezení na regulované subjekty nezmiňují. Podmínky za jakých banka/klient souhlas dává (souhlasová obrazovka) nebyly ověřeny.
- Statistika: 5,1 mil. uživatelů v 2025 [V] kolo 1.

**NIA / Identita občana**
- Kdo se smí připojit: **orgány veřejné moci** přes Národní bod; **soukromoprávní subjekt na produkci jen tehdy, když mu právní předpis ukládá ověřovat totožnost elektronickou identifikací**; žádost datovou schránkou DIA s uvedením konkrétního ustanovení zákona. [V] Příručka pro kvalifikované poskytovatele, verze 1.30 z 20. 5. 2026, https://info.identita.gov.cz/download/SeP_PriruckaKvalifikovanehoPoskytovatele.pdf (kopie; přečteno prvních 100 000 znaků, poplatky nebyly nalezeny).
- Atributy (po souhlasu občana, požaduje se minimum): příjmení, jméno, datum a místo narození, země narození, **aktuální adresa (`CurrentAddress`, česky "adresa pobytu", z referenčního registru)**, adresa jako kódy RÚIAN, e-mail, telefon, věk, `IsAgeOver`, pseudonym osoby, typ a číslo dokladu. [V] tamtéž. **Výslovně "trvalý pobyt" zdroj nepíše**; že u občanů ČR jde o adresu trvalého pobytu, jsem nepotvrdil.
- Závěr: **obec (město Beroun nebo jeho organizace) se může připojit jako OVM; soukromý provozovatel platformy obecně ne.** Zda smí obec data použít pro ověření občanství v platformě provozované třetí stranou (účelové omezení), nepodařilo se ověřit. [Z] doporučuji právní posouzení.

**mojeID**
- Stránka pro poskytovatele: roční paušál bez poplatku za uživatele nebo transakci (částka není na stránce), úroveň přihlášení volí poskytovatel (heslo až certifikovaný klíč), cílí na banky, pojišťovny, veřejnou správu atd. Atributy ani to, zda je adresa ověřená, stránka neuvádí. [V] https://www.mojeid.cz/cs/provider/ (kopie z 13. 12. 2026).
- Seznam atributů a ověřenost adresy: **nepodařilo se ověřit** (pokus o dokumentaci mojeID skončil chybou stránky; stránka Signicat o mojeID atributy neobsahuje).

**eDoklady a česká EUDI peněženka (Valetka): rozpor z kola 1 rozhodnut**
- **Primární zdroj státu (DIA), tisková zpráva z 24. 11. 2026: smlouva s dodavatelem má být podepsána do konce listopadu 2026, peněženka bude ke stažení do konce roku 2027**; dodavatel (koncesionář) je konsorcium vedené Wultrou; start s ověřenou identitou, občanským průkazem, řidičským oprávněním, ověřením věku a zastupováním; použití dobrovolné a zdarma; **od konce 2027 mají vybrané soukromé firmy (banky, operátoři, dopravci) povinnost peněženku přijímat**; DIA povede registr oprávněných ověřovatelů. [V] https://www.dia.gov.cz/cs/aktuality/stat-vybral-dodavatele-evropske-penezenky-digitalni-identity (kopie z 12. 12. 2026).
- Tentýž termín potvrzuje Lupa.cz z 24. 11. 2026 (do konce 2027; nezávislá certifikace v Q2 až Q3 2027; koncese na pět let; první podrobnosti začátkem 2027) [V-sek] https://www.lupa.cz/aktuality/konec-noseni-penezenky-cesko-bude-mit-digitalni-doklady-valetka-vyridite-s-ni-urady-i-banky-v-cele-eu/ a Expats.cz z kola 1.
- **Starší tvrzení "přelom 2026/2027 / začátek 2027" pochází z tiskové zprávy DIA z 21. dubna 2026** (https://www.dia.gov.cz/media/3344/download/..., "na přelomu roku 2026 a 2027", první online využití začátkem 2027) a z Biometric Update (únor 2026); **je přebito zprávou z 24. 11. 2026.** [V]
- **eDoklady:** aplikace byla v říjnu 2025 při volbách nedostupná (selhání; ředitel DIA rezignoval) [V-sek] https://www.echo24.cz/a/HZdQz/... (10. 10. 2025); v dubnu 2026 ji DIA optimalizovala pro podzimní komunální volby a čekala přes milion uživatelů [V-sek] https://www.ceskenoviny.cz/zpravy/statu-zbyva-do-unora-2027-digitalizovat-24-procent-svych-sluzeb/2815424 (21. 4. 2026). Současný stav (po volbách, případně po údajném kybernetickém útoku zmíněném jen v titulcích) se **nepodařilo ověřit**.
- Jaké atributy (zejména **adresa**) bude peněženka obsahovat: DIA uvádí "občanský průkaz, řidičské oprávnění, věk, zastupování"; **adresa trvalého pobytu mezi uvedenými položkami není**. [V] DIA 24. 11. 2026. Pravidla pro soukromé ověřovatele (kromě povinných skupin) nezjištěna.

**Lze strojově doložit "bydlí bez trvalého pobytu"?**
- V žádném ověřeném kanálu (Bank iD adresa, NIA `CurrentAddress`, peněženka) jsem nenašel atribut "bydlí, ale nemá trvalý pobyt". Bank iD má kontaktní adresu z vlastních systémů banky (neověřená registrem) [V] katalog v11 pozn. 5; to je nejblíže, ale jen deklarace klienta banky.
- Právní kategorie "obec ho eviduje jako obyvatele bez trvalého pobytu" v zkoumaných zdrojích není. [Z] Zůstává postup z kola 1: ruční vydání městem (listina, kód poštou, potvrzení zaměstnavatele/školy) jako **slabší úroveň**.

#### C. Formáty potvrzení

| Formát | Stav k 13. 12. 2026 | Zdroj |
|---|---|---|
| **SD-JWT** | **RFC 9901** "Selective Disclosure for JSON Web Tokens", Proposed Standard, listopad 2025 | [V] https://www.rfc-editor.org/info/rfc9901 (kopie z 13. 12. 2026) |
| **SD-JWT VC** | **Stále Internet-Draft, ve frontě RFC Editoru** ("RFC Ed Queue, Awaiting Editor Assignment"), revize **-28** ze 30. 11. 2026, RFC číslo nepřiděleno; IANA stav "Waiting on Authors". Obsahuje `vct`, `cnf`, rozlišení klíče vydavatele přes `/.well-known/jwt-vc-issuer` nebo `x5c`, Type Metadata. | [V] https://datatracker.ietf.org/doc/draft-ietf-oauth-sd-jwt-vc/ (kopie z 10. 12.) a verze -26 https://www.ietf.org/archive/id/draft-ietf-oauth-sd-jwt-vc-26.html (6. 11. 2026) |
| **W3C VC Data Model 2.0** | **W3C Recommendation, 15. 5. 2025**; zabezpečení: Data Integrity (např. `ecdsa-sd-2023`, `bbs-2023`), VC-JOSE-COSE, SD-JWT. Status Data Integrity a vc-jose-cose v načteném textu nebyl uveden. | [V] https://www.w3.org/TR/vc-data-model-2.0/ (kopie z 12. 12. 2026) |
| **BBS** | **draft-irtf-cfrg-bbs-signatures-15** (19. 11. 2026), IRTF/CFRG, zamýšlený status Informational, "Active RG Document", **není RFC**, žádný záznam ve frontě RFC Editoru. Cryptosuite `bbs-2023` ve VC 2.0 je odvozen. Verzi bez vázání na vydavatele (blind/pseudonym) nepodařilo se ověřit. | [V] https://datatracker.ietf.org/doc/draft-irtf-cfrg-bbs-signatures/ (kopie) |
| **did:web** | Návrh metody (CCG-style), stránka neuvádí číslo verze, datum ani status; rozlišení: `https://doména/.well-known/did.json`; **bez definovaných postupů autentizace zápisu a bez formální rotace**; závislost na DNS a TLS; doporučuje DNSSEC/DoH. | [V] https://w3c-ccg.github.io/did-method-web/ (kopie) |
| **did:plc** | Spec označena **v0.1**; operace podepisují rotační klíče; operace tvoří log, centrální adresář je validuje. README uvádí, že **v roce 2026 vznikla "PLC Organization" jako neutrální správce**. (Detaily o švýcarském spolku z kola 1 neověřeny.) | [V] https://github.com/did-method-plc/did-method-plc (kopie z 2. 10. 2026) |

[Z] Důsledek: SD-JWT (RFC) je pevný základ; SD-JWT VC je po schválení IESG a čeká jen redakční práci, takže zásadní změny jsou málo pravděpodobné, ale číslo RFC a drobnosti budou až po vydání. BBS (nelinkovatelnost, selektivní odhalování bez opakovaných vydání) zatím není standard; pro odznaky nelinkovatelné mezi ověřovateli by to byla alternativa, **ne pro první verzi**.

### Alternativy

- **Nativní aplikace** (Secure Enclave / Android Keystore) pro hardwarově chráněný klíč; mimo požadavek "hlavní klient je web/PWA".
- **Passkey s PRF** jako obálka na klíč: umožní klíč obnovit na jiném zařízení z téhož passkey (iCloud/Google), ale spoléhá na Apple/Google a na nerovnoměrnou podporu PRF.
- **previewSign (YubiKey 5.8+)** pro zaměstnance/provozovatele s tokenem: zatím nestabilní.
- **mdoc (ISO 18013-5) místo SD-JWT VC:** EUDI počítá s oběma, v tomto kole nečteno. nepodařilo se ověřit.
- **Přijmout omezení a nechat potvrzení vydávat jen město** bez přímé integrace Bank iD/NIA u provozovatelů.

### Co chybí vůči návrhu

1. **Podpis každého záznamu klíčem zařízení u uživatelů s passkey/hardware tokenem:** standardizované rozšíření není (L3 ho neobsahuje; previewSign je early access).
2. **Strojové potvrzení "bydlí bez trvalého pobytu":** žádný ověřený zdroj.
3. **Ověření adresy pro děti do 15 let** přes Bank iD IDENTIFY (věkový limit).
4. **Spolehlivá trvanlivost klíče v prohlížeči (iOS).**
5. **Bank iD / NIA smluvní model pro více provozovatelů** (zákaz integrace do služeb jiných osob; NIA soukromým jen na základě zákona).
6. **Peněženka EUDI:** nebude dřív než konec 2027 a adresa mezi uvedenými atributy není.

### Rizika

- Ztráta klíče zařízení (smazání dat, 7 denní ITP v Safari mimo plochu, změna telefonu) = ztráta anonymní identity a potvrzení; nutná obnova a tichá rotace.
- Neověřená podpora PRF u Safari bezpečnostních klíčů (otevřené chyby WebKitu) a závislost na Apple/Google správcích passkey.
- Úhel právního výkladu: použití dat NIA obcí pro třetí stranu; smluvní podmínky Bank iD.
- Pevný odkaz na draft (SD-JWT VC) před vydáním RFC.
- Cena: při 20 000 občanech by IDENTIFY (20 Kč/rok) činil asi 400 000 Kč/rok při plném zapojení [Z, výpočet z ceníku bez DPH a bez slev] plus aktivace 30 000 Kč; reálný podíl ověřených bude nižší (ověření je dobrovolné).

### Zdroje

- https://caniuse.com/mdn-api_subtlecrypto_generatekey_ed25519
- https://blog.ipfs.tech/2025-08-ed25519/
- https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/generateKey
- https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API/WebAuthn_extensions
- https://www.w3.org/TR/webauthn-3/
- https://developers.yubico.com/Passkeys/Passkey_concepts/Security_key_capabilities/Signing_Extension_Preview.html
- https://www.corbado.com/blog/passkeys-prf-webauthn.md (sekundární)
- https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/
- https://webkit.org/tracking-prevention/
- https://webkit.org/blog/14403/updates-to-storage-policy/
- https://bankid.cz/files/Bank-iD_SeP_Priloha-c.-2-katalog_v11.pdf
- https://bankid.cz/files/Bank-iD_SeP_Priloha-c.-5-cenik.pdf
- https://bankid.cz/files/Bank-iD_SeP_Priloha-c.-1-smluvni-podminky.pdf
- https://developer.bankid.cz/docs/high_level_overview
- https://info.identita.gov.cz/download/SeP_PriruckaKvalifikovanehoPoskytovatele.pdf
- https://www.mojeid.cz/cs/provider/
- https://www.dia.gov.cz/cs/aktuality/stat-vybral-dodavatele-evropske-penezenky-digitalni-identity
- https://www.lupa.cz/aktuality/konec-noseni-penezenky-cesko-bude-mit-digitalni-doklady-valetka-vyridite-s-ni-urady-i-banky-v-cele-eu/
- https://www.ceskenoviny.cz/zpravy/statu-zbyva-do-unora-2027-digitalizovat-24-procent-svych-sluzeb/2815424
- https://www.echo24.cz/a/HZdQz/digitalizace-edoklady-eobcanka-digitalni-projekty-stavebni-rizeni-volby-nefunkcnost-informacni-agentura
- https://www.rfc-editor.org/info/rfc9901
- https://datatracker.ietf.org/doc/draft-ietf-oauth-sd-jwt-vc/
- https://www.w3.org/TR/vc-data-model-2.0/
- https://datatracker.ietf.org/doc/draft-irtf-cfrg-bbs-signatures/
- https://w3c-ccg.github.io/did-method-web/
- https://github.com/did-method-plc/did-method-plc

---

## 4. Kořenový klíč a delegace

### Doporučení pro demo

1. Kořen jako **sada veřejných klíčů a práh m z n v jednom podepsaném souboru "root" ve stylu TUF** (role, `threshold`, `expires`); podepisují m z n držitelů **běžnými podpisy** (každý svým tokenem), žádná prahová kryptografie. [Z]
2. Tokeny: **YubiKey 5 s Ed25519 přes PIV (firmware 5.7+)** nebo ECDSA P-256 přes PIV (všechny 5.x), případně OpenPGP. [V] viz D.
3. Pověření provozovatele na 90 dní jako podepsaný dokument s `exp` (např. delegace ve stylu UCAN nebo cílová role TUF s `expires` = 90 dní). [Z]
4. Obřad rotace předvést na papíře: nový root podepsaný starým prahem.

### Doporučení pro ostrý provoz

1. **TUF jako model a pokud možno nástroj:** root s prahy, `targets`/delegované role pro seznam provozovatelů a jejich pověření, `timestamp` a `snapshot` online roli jen pro čerstvost. Provozní nástroj **tuf-on-ci** (běží v CI platformě, podpis hardwarovými klíči a Sigstore, "řízené podpisové události"); popisuje se jako "nový projekt, dokumentace chybí", vhodný pro repozitáře s nízkou až střední frekvencí změn. [V] viz D.
2. **Počet držitelů n ≥ m + 2** a záložní, fyzicky oddělený postup obnovy (viz postup výměny); jinak ztráta více než n−m tokenů znamená nemožnost vydat nový root. [Z] z pravidel TUF.
3. **Kořenový klíč offline** na tokenech, **online klíč jen pro krátkodobé role**; pověření provozovatelů 90 dní, odvolání = nižší doba platnosti + záznam v logu (kap. 5).
4. **FROST nepoužívat**, dokud tokeny neumí prahové podpisy.

### Stav

#### D. Kořenový klíč

**YubiKey 5: co opravdu umí** (Yubico Technical Manual, https://docs.yubico.com/hardware/yubikey/yk-tech-manual/yk5-apps.html, kopie; datum stránky neznámé):

| Aplikace | Algoritmy | Firmware |
|---|---|---|
| **PIV** | RSA-1024/2048, ECC P-256, P-384 | 5.0.x až 5.6.x |
| PIV | + RSA-3072/4096, **Ed25519, X25519** | **5.7.x** |
| **OpenPGP** | ECC: secp256r1, secp256k1, secp384r1, secp521r1, brainpool, **curve25519 (Ed25519 jen podpis/ověření, X25519 jen dešifrování)**, RSA-2048+ | ECC od **5.2.3** (u Ed25519 stránka neuvádí přesnou verzi) |
| **FIDO2** | ES256 (P-256) vše; **EdDSA (Ed25519) od 5.2.x**; P-384 od 5.6.x | viz řádek |

Další: PIV politika dotyku a PIN se nastavuje při generování/importu klíče a nelze ji změnit; **atestace PIV funguje jen u klíčů vygenerovaných na zařízení**; u 5.7 lze klíče přesouvat mezi sloty. RSA-1024 a X25519 nejsou povoleny na FIPS 140-3 zařízeních. [V] tamtéž. Pozn.: **FIDO2 klíče podepisují jen přes WebAuthn/CTAP strukturu** (viz kap. 3), pro podpis libovolného souboru se hodí **PIV nebo OpenPGP**, ne FIDO2. [Z] (previewSign na 5.8 je zatím nestabilní, viz kap. 3.)

**Nástroje pro m z n s hardwarovými tokeny**
- **TUF** (běžné podpisy m z n; každý klíč se započítá jednou): [V] viz níže.
- **tuf-on-ci**: lokální podpisový nástroj s hardwarovými klíči (YubiKey) a Sigstore; "delegace s prahy podpisů"; automatický online podpis přes cloudové KMS (Google Cloud, Azure, AWS) nebo Sigstore. Verze vydání nezjištěna. [V] https://github.com/theupdateframework/tuf-on-ci (kopie z 5. 10. 2026).
- **Sigstore root signing:** projekt používá tuf-on-ci, pět aktuálních držitelů klíčů, osobní hardwarové klíče, online podpis KMS klíčem alespoň co 3 dny kvůli expiraci online podpisů; změny držitelů probíhají průběžně (měsíční tabulka). Hodnotu prahu a model tokenů (zda YubiKey) stránka neuvádí. [V] https://github.com/sigstore/root-signing (kopie z 30. 10. 2026). Slouží jako reálný příklad velikosti a procesu, ne jako zdroj parametrů.
- **GnuPG / PIV nástroje** pro m z n: jednotlivé podpisy lze kombinovat a ověřovat prahově vlastním ověřovačem. Konkrétní hotový nástroj pro libovolné soubory (mimo TUF) se **nepodařilo najít ani ověřit**.

**The Update Framework (TUF)**
- **Verze specifikace 1.0.37, poslední změna 8. 10. 2026**; čtyři vrcholové role **root, targets, snapshot, timestamp** + volitelná role mirrors; root deleguje důvěru; každý klíč roli drží s **thresholdem** (metadata platí, jen když je podepsal aspoň práh různých klíčů; stejný `keyid` se počítá jednou); metadata mají `expires` (UTC) a klient nesmí věřit prošlým; spec vyžaduje shodu s TAP 6, 9, 10 a 11 pro verze 1.x.y. [V] https://theupdateframework.github.io/specification/latest/ (kopie z 12. 12. 2026).
- **Rotace root:** nový root N+1 musí být ověřen **prahem klíčů z důvěryhodné verze N i prahem klíčů z nového souboru**; klient stahuje mezilehlé verze po jedné; staré verze root musí zůstat dostupné. [V] tamtéž.
- Podporované typy klíčů (Ed25519, ECDSA) v textu nebyly čteny. nepodařilo se ověřit.
- CNCF graduated (z kola 1, [P], nově neověřeno).

**Sigstore**
- Fulcio (CA pro krátkodobé certifikáty), Rekor (transparentní log), Cosign (klient); **vyžaduje OIDC identitu** (e-mail, servisní účet, CI workflow). Doba platnosti certifikátu na stránce není. Rekor v2 a TUF stránka v přehledu neuvádí. [V] https://docs.sigstore.dev/about/overview/ (kopie).
- [Z] Pro kořenový klíč města **nevhodný** (závisí na externím OIDC a vydavateli); jako vzor krátkodobých pověření a veřejného logu užitečný.

**UCAN**
- Repozitář specifikace uvádí **Version 1.0.0**; dílčí specifikace: **Delegation** (povinná), **Invocation** (povinná), Promise, Revocation (doporučené). Každá delegace musí pověření zachovat nebo **zúžit (attenuate)**; platnost řetězce = od nejpozdějšího `nbf` do nejdřívější `exp`; `exp` doporučen, `null` = neomezeně; tolerance hodin ±60 s. [V] https://github.com/ucan-wg/spec (kopie z 15. 10. 2026). Zda je 1.0.0 označena jako final/draft, stránka neuvádí; adopce nezjišťována.
- [Z] UCAN odpovídá "město deleguje provozovateli zúžená práva na 90 dní"; není to standard organizace (IETF/W3C), je to specifikace komunitní, což je v rozporu s přáním "jen otevřené standardy" (viz Rizika).

**FROST (RFC 9591)**
- Standard prahových Schnorr podpisů, dvě kola. [V] https://www.rfc-editor.org/rfc/rfc9591 (z kola 1).
- **Proč ne s tokeny:** technický manuál YubiKey 5 pro PIV, OpenPGP a FIDO2 FROST ani žádnou prahovou operaci **neuvádí** (viz tabulka; závěr z nepřítomnosti, ne výslovné prohlášení výrobce) [V + Z]. Token vždy provede **úplný podpis celým soukromým klíčem**; FROST vyžaduje, aby každý účastník vydal jen **částečný podpis** z podílu klíče (dvě kola s komunikací, nonce), což běžná firmware sada neumožňuje. [Z]
- Důsledek: FROST by běžel v softwaru držitelů, takže podíly klíče by nebyly v tokenu; ztratí se hlavní výhoda hardwaru. Prahový ECDSA/Ed25519 na tokenech v tomto kole nenalezen.

**Doporučený postup výměny držitele (odvozený z pravidel TUF; neexistuje jako hotový dokument ověřený v tomto kole)** [Z]
1. **Příprava:** nový držitel dostane token (YubiKey 5.7+), **klíč vygeneruje na zařízení** (PIV; jen tak funguje atestace) s politikou PIN + dotyk; veřejný klíč a atestační certifikát předá ověřitelným kanálem (osobně, otisk čten nahlas).
2. **Návrh root N+1:** nová sada klíčů (starý držitel odstraněn, nový přidán), nový práh (pokud se mění), nová `expires`, zvýšené číslo verze.
3. **Podpis:** **práh m držitelů z verze N** a zároveň **práh z nové sady N+1** (musí podepsat i nový držitel, pokud je potřeba k prahu nové sady). Obřad se zaznamenává a ve veřejném logu se zveřejní otisk root N+1 a čas.
4. **Publikace:** root N+1 se zveřejní vedle N; **staré verze root zůstanou dostupné**, aby se mohl přesunout i klient, který dlouho nebyl online.
5. **Likvidace:** odstupující držitel token odevzdá/zničí, pokud je dostupný; v případě ztráty/kompromitace se zrychlí cyklus: vydá se root N+1 ihned a pověření vydaná starými klíči se přepodepíší.
6. **Zkouška:** nezávislý klient ověří řetězec N → N+1 a stáhne pověření provozovatele.
- Pokud odejde více držitelů, než dovoluje práh (**ztráta více než n − m tokenů**), nový root nelze vydat; to je důvod pro n ≥ m + 2 a zapečetěné záložní držitele. [Z]
- Nastavitelný práh: root definuje práh každé role samostatně, změna prahu je tedy také změna root podepsaná starým prahem. [V] TUF spec (viz výše).

### Alternativy

- **Prosté detached podpisy m z n** (např. OpenPGP nebo vlastní JSON), bez TUF: jednodušší, ale bez rotace a expirace; sami bychom si napsali pravidla.
- **Sigstore** pro provozovatele: bezklíčové, ale závislé na externím OIDC.
- **UCAN** pro delegaci: vhodný model, ale komunitní specifikace.
- **FROST / prahový ECDSA** pro 1 klíč s m z n podílů: standardizováno (FROST), ale ne pro tokeny.
- **Cloud KMS / HSM** pro kořen: jednodušší, ale závislost na dodavateli a bez osobního držení.

### Co chybí vůči návrhu

1. **Hotový nástroj pro m z n podepisování libovolných dat YubiKey tokeny**: nalezen tuf-on-ci (TUF metadata) a Sigstore jako příklad, pro obecné dokumenty ne.
2. **Delegace "město → provozovatel na 90 dní" jako standard**: v TUF je to delegovaná role s `expires`, v UCAN delegace s `exp`; žádný standard IETF/W3C (UCAN je komunitní).
3. **Odvolání pověření:** mimo TUF/UCAN je třeba vlastní seznam (UCAN revocation je "doporučená" část).
4. **Token s FROST**: neexistuje.
5. **Ed25519 v TUF** a konkrétní formát podpisů z PIV: nepodařilo se ověřit.

### Rizika

- **Procesní:** ztráta tokenů, odchod držitelů, obřad bez záznamu; zdroje potvrzují jen princip, ne naše parametry.
- **Nezralost nástrojů:** tuf-on-ci sám uvádí "nový projekt, dokumentace chybí".
- **Firmware:** PIV Ed25519 jen 5.7+; starší tokeny jen P-256.
- **Open standardy vs. UCAN:** UCAN není standard standardizační organizace; TUF je specifikace komunity (nikoli IETF RFC), s oficiální verzí 1.0.37. [Z]
- **FIPS:** X25519 a RSA-1024 nejsou na FIPS zařízeních (relevantní, pokud by se vyžadovala certifikace).

### Zdroje

- https://docs.yubico.com/hardware/yubikey/yk-tech-manual/yk5-apps.html
- https://developers.yubico.com/Passkeys/Passkey_concepts/Security_key_capabilities/Signing_Extension_Preview.html
- https://theupdateframework.github.io/specification/latest/
- https://github.com/theupdateframework/tuf-on-ci
- https://github.com/sigstore/root-signing
- https://docs.sigstore.dev/about/overview/
- https://github.com/ucan-wg/spec
- https://www.rfc-editor.org/rfc/rfc9591

---

## Co se oproti prvnímu kolu změnilo

| Bod z kola 1 | Kolo 1 | Kolo 2 |
|---|---|---|
| **Termín české EUDI peněženky** | rozpor (konec 2026, začátek 2027, konec 2027); "neověřeno u DIA" | **Rozhodnuto: DIA 24. 11. 2026, ke stažení do konce roku 2027**; starší "přelom 2026/2027" pochází z DIA z 21. 4. 2026 a je přebito. Povinné přijímání vybranými soukromými firmami od konce 2027. Adresa mezi uvedenými atributy není. |
| **Ed25519 ve WebCrypto** | [P], neověřeno | [V] Chrome/Edge 137, Firefox 129, Safari 17.0 (iOS 17.0) |
| **Passkeys pro podpis libovolných dat** | "nenalezeno, neověřeno" | **L3 (Recommendation 25. 8. 2026) rozšíření pro podpis neobsahuje** (ověřeno z obsahu); existuje Yubico `previewSign` (5.8+, early access, nepoužít v produkci) |
| **PRF v Safari** | "nejednotná" | iOS/macOS Safari 18+ s iCloud Keychain, bezpečnostní klíče až 26.4 s otevřenými chybami (jen sekundární zdroj) |
| **Životnost úložiště iOS** | "může smazat po 7 dnech" | [V] ITP 7 dní pro Safari záložky; plocha vyňata; kvóta/vyhazování po původech; `persist()` heuristika |
| **Bank iD** | atribut adresy neověřen | [V] `profile.addresses` existuje (4 ze 5 služeb), bez příznaku "trvalý pobyt" (jen `type`); ceník: IDENTIFY 20 Kč/rok, 30 000 Kč aktivace; podmínky: nesmí se integrovat do služeb jiných osob; IDENTIFY jen od 15 let |
| **NIA** | neověřeno | [V] obec ano (OVM), soukromý subjekt jen když to ukládá zákon; atribut `CurrentAddress` ("adresa pobytu") |
| **mojeID** | neověřeno | jen obecná informace (roční paušál), atributy dále neověřeny |
| **SD-JWT / SD-JWT VC** | "stav RFC neověřen" | **SD-JWT = RFC 9901 (listopad 2025); SD-JWT VC = draft -28 ve frontě RFC Editoru** |
| **VC 2.0** | z paměti | [V] W3C Recommendation 15. 5. 2025 |
| **BBS** | "nepodepsáno standardem; neověřeno" | [V] draft-irtf-cfrg-bbs-signatures-15, Informational, není RFC |
| **did:web / did:plc** | [P] | [V] did:web draft bez verze/stavu, bez rotace; did:plc spec v0.1, 2026 vznikla PLC Organization |
| **YubiKey** | "neověřeno" | [V] PIV Ed25519 od 5.7; OpenPGP ECC od 5.2.3; FIDO2 EdDSA od 5.2.x; FROST neuveden |
| **TUF** | [P] | [V] spec 1.0.37 (8. 10. 2026); prahy, expirace a rotace root popsány |
| **UCAN** | stav neověřen | [V] repozitář uvádí Version 1.0.0 (delegation, invocation povinné; revocation doporučená) |
| **Sigstore** | [P] | [V] základ komponent a nutnost OIDC; Rekor v2 nepotvrzen |
| **Výměna držitele** | jen "standardní postup v TUF" | popsán postup (odvozený z pravidel TUF, označen [Z]) |

**Nové rozpory/závěry s návrhem:**
- Model "město nabízí ověření přes Bank iD ostatním provozovatelům" je v rozporu s podmínkami Bank iD (zákaz integrace do služeb jiných osob); NIA pro soukromé provozovatele je uzavřená.
- Pro "bydlí bez trvalého pobytu" žádný strojový zdroj.
- UCAN a TUF nejsou standardy IETF/W3C; "jen otevřené standardy" je u delegace jen částečně splnitelné (SD-JWT RFC 9901 ano).

---

## Stále neověřeno

1. **Primární zdroj pro PRF v Safari** (verze 18+, 26.4 pro klíče): jen blog Corbado (stav srpen 2026) a fórum Apple; poznámky k vydání WebKit/Safari nebyly čteny.
2. **Text § 10.2 WebAuthn L3** (autenticator extensions); pouze obsah klientských rozšíření. Stav W3C Passkey Document Signing CG a zda se `sign` rozšíření bude přidávat do L4 / CTAP.
3. **Ed25519 non-extractable zvlášť** v Safari/Firefoxu (Ed25519 + `extractable=false`); uložení CryptoKey v IndexedDB (structured clone) ze specifikace.
4. **Změny iOS 26/27 v politice úložiště** (zdroje WebKit k ITP jsou z roku 2023 a z blogu o Safari 17).
5. **Zda `persist()` chrání proti ITP** (Apple oficiálně neuvádí).
6. **Reálné vzory "klíč zařízení"** ve webových aplikacích (nenalezen shrnující zdroj).
7. **Bank iD:** přesně které služby mají `profile.addresses` (a zda CONNECT); hodnoty `addresses.type`; souhlasová obrazovka; právní podmínky pro nebankovní zákazníky; poplatky u dalších objemových slev.
8. **NIA:** zda `CurrentAddress` u občanů ČR odpovídá trvalému pobytu; poplatky; zda obec smí data použít pro platformu provozovanou třetí stranou; konkrétní podmínky pro soukromé subjekty podle zákona č. 250/2017 Sb. (text zákona nečten).
9. **mojeID:** seznam atributů, ověřenost adresy, cena (částka); atributy "Identita občana" v mojeID.
10. **eDoklady:** stav po volbách (podzim 2026) a údajný kybernetický útok (jen titulky v bočním panelu); jak a zda se eDoklady/Valetka budou nabízet obcím a soukromým ověřovatelům před 2028.
11. **Obsah Valetky:** zda bude obsahovat adresu pobytu (v tiskové zprávě DIA není) a pravidla pro nepovinné soukromé ověřovatele.
12. **SD-JWT VC:** část textu drafu (po § 7.3) nečtena, zda draft zmiňuje DID; číslo RFC a datum vydání.
13. **BBS:** stav doplňkových draftů (blind signatures, pseudonymy); status Data Integrity 1.0 a vc-jose-cose.
14. **Švýcarský spolek PLC / PLC Organization** (README jen potvrzuje vznik organizace v 2026).
15. **YubiKey:** přesná verze firmwaru pro Ed25519 v OpenPGP; blog Yubico o 5.8 (nečten); zda previewSign podporují prohlížeče; dokumentace YubiKey pro FROST (potvrzena jen nepřítomnost v technickém manuálu).
16. **TUF:** podporované typy klíčů (Ed25519/ECDSA) a jejich zápis; práh a typ tokenů u Sigstore root-signing; verze tuf-on-ci a jeho signer manual; CNCF graduated.
17. **Nástroj pro m z n podepisování libovolných dokumentů tokeny mimo TUF:** nenalezen.
18. **UCAN:** zda je 1.0.0 finální nebo release candidate; reálná adopce, stav revocation.
19. **Sigstore:** doba života certifikátu Fulcio, Rekor v2/tile log, GA stav.
20. **Limit stahování:** kvůli vyčerpanému sdílenému limitu (100/hod) nebyly provedeny: stránka WebKit o PRF, ověření zákona 250/2017 Sb., dokumentace mojeID, blog Yubico 5.8, specifikace did:key, text SD-JWT VC za § 7.3.

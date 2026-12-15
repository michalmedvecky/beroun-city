# Veřejná data o městě Beroun a okrese Beroun: konečný sloučený přehled pro demo otevřené městské platformy

**Stav k 15. 12. 2026.** Tento soubor slučuje tři kola průzkumu. Starší kola dat nejsou součástí repozitáře; kde text odkazuje na „kolo 1“ nebo „kolo 2“, jde o dřívější pracovní verze téhož průzkumu.

**Značky u údajů:**
- **[V]** ověřeno čtením obsahu (stránky, dokumentu nebo odpovědi API).
- **[E]** odkaz existuje (objevil se ve výsledcích hledání nebo jako odkaz na ověřené stránce), obsah jsem nečetl.
- **[N]** neověřeno.

Pozn. k čtení: WebFetch vrací obsah přes shrnující model a často z uložené kopie (datum uvádím tam, kde ho nástroj sdělil). Nic nebylo hromadně stahováno; k Wikimedia Commons proběhlo několik desítek malých dotazů API. Hosty `cs.wikipedia.org`, `en.wikipedia.org`, `www.wikidata.org` a `query.wikidata.org` proxy z příkazové řádky odmítla a WebFetch jejich stránky (kromě jednoho výpisu okresu) nenačetl. Proto u odkazů na Wikipedii a Wikidata platí [E], ne [V].

---

## 1. Shrnutí pro netechnika

1. **Turistický průvodce okresem má pevný základ.** Seznam 85 obcí okresu Beroun jsem ověřil ze Wikipedie [V]. K němu jsem sestavil 45 míst a tras rozdělených podle skupin návštěvníků. U 41 z nich existuje na Wikimedia Commons kategorie s fotografiemi (u 39 jsem navíc u vzorku tří souborů přečetl licenci: CC0, CC BY, CC BY-SA, volné dílo nebo Free Art License). Čtyři místa v seznamu fotografie na Commons nemají (Městské muzeum Žebrák, aquapark, kino, muzeum keramiky) a dvě další místa mimo číslovaný seznam také ne (Papilonia, cyklostezka podél Berounky).
2. **Doprava:** vlaky S6, S7, S70 a další a autobusy včetně městských linek 861 a 862 jsou oficiálně součástí PID [V]. Jízdní řády PID jsou otevřená data (CC BY 4.0). Polohy a zpoždění vozidel PID jdou přes Golemio API s bezplatným klíčem; limity jsem nenašel. **Zpoždění vlaků Správy železnic otevřeně k dispozici nejsou** [V]. Strojová data o uzavírkách se nezískají volně, jde o smluvní odběr (NDIC) [V].
3. **Mapy:** OpenStreetMap (ODbL, uvádět zdroj), výřez Středočeského kraje 174 MB z Geofabriku [V]. Mapy.com API má zdarma 250 000 kreditů měsíčně, ale zakazuje ukládání dlaždic a výsledků [V]. Data ČÚZK (adresy RÚIAN, ortofoto) jsou zdarma pod CC BY 4.0 [V].
4. **Peníze a rozhodování:** Hlídač státu je pod CC BY 4.0 s přísnou povinností uvádět zdroj u každého údaje (pokuta 600 000 Kč) [V]. Registr smluv publikuje měsíční XML výpisy [V]. Monitor státní pokladny má otevřená data včetně výkazů obcí [V]. Město má profil zadavatele (E-ZAK) a usnesení rady a zastupitelstva jako 735 PDF [V].
5. **Adresář:** ARES má REST API [V]. Rejstřík škol (MŠMT), registr zdravotnických zařízení (CSV, měsíčně) a seznam lékáren SÚKL existují jako otevřená data. Spolky jsou v otevřených datech justice, sportovní kluby žádný společný zdroj nemají.
6. **Městské organizace:** našel jsem oficiální weby městského kulturního centra, knihovny, infocentra, muzea a aquaparku. **Nejlepší nález: web Muzea Českého krasu nabízí RSS a iCal kalendář** [V]. Technické služby vlastní oficiální web nenašly a o koupališti na Velkém sídlišti není jasné, zda je v provozu.
7. **Nové zjištění o městě:** Beroun je obec s rozšířenou působností, takže od 1. 2. 2022 má ze zákona zveřejňovat metadata své úřední desky jako otevřená data [V]. V katalogu otevřených dat se mi ji ale ani napodruhé nepodařilo najít [N]; je to dobrá otázka pro město.
8. **Opravy dřívějších kol:** Podbrdské muzeum je v Rožmitále pod Třemšínem (okres Příbram), do okresu Beroun nepatří. Hrad Branov také ne. Hlídač státu je od 8. 11. 2026 pod CC BY 4.0 (potvrzeno čtením licence).

---

## 2. Deset nejlepších úlovků pro demo

1. **Muzeum Českého krasu má RSS a iCal kalendář** (`muzeum-beroun.cz`, RSS `http://muzeum-beroun.cz/?feed=rss2`) [V]. Jediný ověřený strojově čitelný kalendář akcí instituce v Berouně. Ukázka: kalendář akcí, "Dnes v Berouně". Zaujme tím, že hned funguje bez dohody.
2. **Volné fotografie k 41 místům okresu na Wikimedia Commons** (kapitola 5) [V]. Ukázka: karty míst v turistickém průvodci s autorem a licencí. Řeší největší právní problém průvodce.
3. **PID: vlaky S6, S7, S70 a autobusy v Berouně ověřeny na stránkách PID** (kapitola 6) [V], GTFS pod CC BY 4.0 [V]. Ukázka: "Vlakem z Prahy" (S7 na Karlštejn, Srbsko, Beroun), odjezdy z nádraží.
4. **Hlídač státu s jasnými podmínkami** [V]: přesné znění v kapitole 8. Ukázka: "Kam jdou peníze města" a odpovědi AI asistenta s odkazem na zdroj.
5. **Registr smluv: měsíční XML výpisy** (`data.smlouvy.gov.cz`) [V]. Ukázka: poslední smlouvy města, bez zásahu do cizích systémů.
6. **ČÚZK: adresy RÚIAN a ortofoto zdarma pod CC BY 4.0** [V]. Ukázka: "Moje ulice", vzdálenost sousedských nabídek, podkladová mapa bez omezení Mapy.com.
7. **OpenStreetMap a Geofabrik: výřez Středočeského kraje 174 MB** [V]. Ukázka: nabíječky, lavičky, hřiště, trasy pro všechny skupiny turistů nad jedním podkladem.
8. **Usnesení rady a zastupitelstva: 735 PDF, nejnovější z 9. 12. 2026** [V], profil zadavatele E-ZAK [V]. Ukázka: vyhledávání v rozhodnutích města a AI asistent s odkazem na PDF.
9. **Monitor státní pokladny: otevřená data včetně výkazů obcí FIN 2-12 M** [V]. Ukázka: "Rozpočet města jednoduše".
10. **Návštěvnická karta Berounska + infocentrum s propojením na NextBike, EasyPark, PID Lítačka** [V u infocentra]. Ukázka: odznaky a výzvy za návštěvu míst; partneři karty jsou jen [E] (podmínky převzetí seznamu nejsou ověřeny).

---

## 3. Souhrnná tabulka zdrojů

Dojem: V = vysoký, S = střední, N = nízký. Stav ověření: V/E/N podle značek výše.

| Zdroj | Co | Přístup | Licence | Čerstvost | Funkce dema | Dojem | Stav |
|---|---|---|---|---|---|---|---|
| mesto-beroun.cz RSS `/api/rss/` | 100 posledních aktualit | RSS 2.0, Atom | žádná (tiráž) | 9. 12. 2026 | Dnes v Berouně, AI | V | V (kolo 2), E |
| mesto-beroun.cz kalendář akcí | 71 akcí, filtry | jen HTML | žádná | 7. 12. 2026 (sitemap) | Kalendář | V | V (kolo 2) |
| Usnesení RM a ZM (město) | 735 PDF, filtr podle orgánu | HTML + PDF | žádná | 9. 12. 2026 | Vyhledávání, AI | S | V |
| Profil zadavatele `zakazky.mesto-beroun.cz` (E-ZAK 5) | zakázky (9 probíhajících) | HTML, bez exportu | neuvedena | říjen 2026 (nejnovější zakázka) | Rozhodování města | S | V |
| Muzeum Českého krasu `muzeum-beroun.cz` | program, otevírací doba, vstupné | RSS, iCal | neuvedena | aktuální | Kalendář, průvodce | V | V |
| MKC Beroun `mkcberoun.cz` | kalendář, kino, galerie, Plzeňka | HTML, bez exportu | neuvedena | aktuální | Kalendář | S | V |
| Infocentrum `infocentrumberoun.cz` | kalendář, ubytování, tipy | HTML | neuvedena | aktuální | Průvodce | S | V |
| Knihovna `knihovnaberoun.cz` | akce, katalog | HTML | neuvedena | prosinec 2026 | Kalendář | S | V |
| PID GTFS `data.pid.cz/PID_GTFS.zip` | jízdní řády | ZIP | CC BY 4.0 | denně, 14 dní dopředu | Doprava | V | V (podmínky), N (obsah) |
| Golemio API | polohy, zpoždění, odjezdy | REST, klíč zdarma | podmínky nenalezeny | živě | Živá doprava | V | V (klíč, základ), N (limity) |
| NDIC (uzavírky) | omezení provozu | HTTP push, smlouva | dle poskytovatele | živě | Uzavírky | N | V (postup) |
| OpenStreetMap | mapa, POI, trasy | extrakt, Overpass | ODbL | průběžně | Mapy | V | V |
| Geofabrik | extrakt Středočeský kraj 174 MB | PBF | ODbL | denně | Mapy | V | V |
| Mapy.com API | dlaždice, geokódování | REST, klíč | smluvní, zákaz ukládání | živě | Mapy, hledání adres | S | V |
| ČÚZK RÚIAN, ortofoto | adresy, ortofoto | ke stažení, služby | CC BY 4.0 | průběžně | Moje ulice | V | V |
| OpenChargeMap | nabíječky | REST, klíč povinný | CC BY 4.0 (uživatelská data) | komunitní | Nabíječky | V | V (licence), N (API) |
| Evidence MPO (dobíjecí stanice) | seznam veřejných stanic | soubor na webu MPO | neověřena | září 2026 (název zprávy) | Nabíječky | S | E |
| Hlídač státu | smlouvy, dotace, zakázky | web, API s klíčem | CC BY 4.0 (od 8. 11. 2026) | průběžně | Transparentnost, AI | V | V |
| Registr smluv | měsíční XML výpisy | `data.smlouvy.gov.cz` | otevřená data, osobní údaje GDPR | denně | Transparentnost | V | V |
| Monitor státní pokladny | výkazy obcí, dotace | RSS, katalog open-data | neuvedena u kanálu | měsíčně | Rozpočet | S | V (kanál), N (obsah) |
| ARES | firmy, instituce | REST, Swagger | neověřena | denně | Adresář | S | V |
| Rejstřík škol MŠMT | školy | open data | MŠMT, bez omezení, uvést zdroj | průběžně | Adresář | S | V (licence) |
| NRPZS (ÚZIS) | zdravotnická zařízení | CSV, 27 MB | neuvedena | měsíčně | Adresář | S | V |
| SÚKL | seznam lékáren | datové rozhraní | neověřena | neověřena | Adresář | S | V (existence), N (detaily) |
| Rejstřík spolků (justice) | spolky | CSV, XML | neověřena | neověřena | Adresář | N | V (příručka 2019) |
| Wikimedia Commons | fotografie míst | API, web | licence po souborech | průběžně | Průvodce | V | V |
| Wikipedie, Wikidata | popisy, souřadnice, Q-ID | web | CC BY-SA / CC0 (z obecné znalosti) | průběžně | Průvodce | V | E |
| Berounsko.net, návštěvnická karta | partneři, brožury | HTML, PDF | neuvedena | 2026 | Odznaky, výzvy | V | E |

---

## 4. Web města a co z něj lze převzít (převzato z kola 2)

Závěry kola 2 jsou zde beze změny; znovu jsem je neověřoval.

- **robots.txt** [V, parafráze nástroje]: jediná skupina `User-agent: *` (platí i pro AI roboty), `Crawl-Delay: 3`, 181 unikátních pravidel Disallow a 1 Allow, odkaz na sitemap. Zakázáno: celá `/pro-turisty/`, celá `/organizace/`, úřední deska, vyhlášky, veřejné zakázky, videopřenosy, ztráty a nálezy, územní plán a mapy, osobní doklady, podklady pro radní a zastupitele a další. **Nezakázáno:** `/api/rss/` (i atom, rss091, rss100), `/sitemap.xml`, kalendář akcí, aktuality, odpadová stránka mimo podstránku dokumentů. Stránka s usneseními (`/mesto-a-urad/rada-a-zastupitelstvo-mesta/usneseni/`) mezi zakázanými cestami výčtu z kola 2 není.
- **Podmínky užití:** žádné; patička "Oficiální stránky města Beroun © 2026", správcem obsahu je město [V]. Převzetí obsahu tedy vyžaduje souhlas města.
- **Provozovatel webu:** Galileo Corporation s.r.o. [V]. Přístupnost: částečný soulad s EN 301 549, přezkum 23. 9. 2024 [V]. Aplikace V OBRAZE `aplikacevobraze.cz` [E].
- **RSS a sitemap:** `https://www.mesto-beroun.cz/api/rss/`, `…/api/rss/?type=atom`, `https://www.mesto-beroun.cz/sitemap.xml` (cca 289 URL) [V].
- **Co převzít:**
  - Strojově (technicky povoleno): RSS (titulek, perex, datum, odkaz), sitemap, kalendář akcí. Právně bez licence: jen titulek, perex, datum, odkaz; plný text a obrázky po souhlasu; Crawl-delay 3 s dodržet.
  - Po dohodě s městem: odpadová stránka, kontakty pracovišť, "Potřebuji zjistit".
  - Jen ručně a s odkazem: texty životních situací a kontaktů.
  - Vůbec ne strojově: `/pro-turisty/`, `/organizace/`, úřední deska, vyhlášky, zakázky, videopřenosy, ztráty a nálezy, územní plán, osobní doklady, podklady pro radní.
- **Doplnění z tohoto kola:** na adrese `/mesto-a-urad/rada-a-zastupitelstvo-mesta/usneseni/` jsou usnesení rady a zastupitelstva (podrobnosti v kapitole 8). Stránka úřední desky neobsahuje žádný odkaz na otevřená data ani export [V].

---

## 5. Kapitola 1: Turistický průvodce okresem Beroun

### 5.1 Seznam obcí okresu [V]

Anglická Wikipedie (`https://en.wikipedia.org/wiki/Beroun_District`, uložená kopie z 7. 9. 2026) uvádí **85 obcí**: Bavoryně, Beroun, Běštín, Březová, Broumy, Bubovice, Bykoš, Bzová, Cerhovice, Chaloupky, Chlustina, Chodouň, Chrustenice, Chyňava, Drozdov, Felbabka, Hlásná Třebaň, Hořovice, Hostomice, Hředle, Hudlice, Hvozdec, Hýskov, Jivina, Karlštejn, Komárov, Koněprusy, Korno, Kotopeky, Králův Dvůr, Kublov, Lážovice, Lhotka, Libomyšl, Liteň, Loděnice, Lochovice, Lužce, Malá Víska, Málkov, Měňany, Mezouň, Mořina, Mořinka, Nenačovice, Nesvačily, Neumětely, Nižbor, Nový Jáchymov, Olešná, Osek, Osov, Otmíče, Otročiněves, Podbrdy, Podluhy, Praskolesy, Rpety, Skřipel, Skuhrov, Srbsko, Stašov, Suchomasty, Svatá, Svatý Jan pod Skalou, Svinaře, Tetín, Tlustice, Tmaň, Točník, Trubín, Trubská, Újezd, Velký Chlumec, Vinařice, Vižina, Vráž, Všeradice, Vysoký Újezd, Zadní Třebaň, Zaječov, Záluží, Zdice, Žebrák, Železná. Šest měst a čtyři městyse (které jsou které, kopie neukázala). Český výpis na `cs.wikipedia.org/wiki/Okres_Beroun` je [E] (objevil se v hledání, WebFetch ho nenačetl). Druhý zdroj ČSÚ (`csu.gov.cz/stc/okres_beroun`) jen odkazuje na soubory s mapou a tabulkami, jejich obsah jsem nečetl [E].

**Nepatří do okresu** [V: nejsou v seznamu]: Křivoklát, Zbiroh, Dobříš, Březnice. Podle Commons také Rožmitál pod Třemšínem (Podbrdské muzeum) a hrad Branov. Také zastávky S7 Řevnice a Dobřichovice nejsou v seznamu (leží v okrese Praha-západ).

### 5.2 Ověřený seznam míst a tras (45 položek)

Sloupce: **Obec** je obec ze seznamu 85 [V]. **Skupiny:** Ro rodiny s dětmi, Pě pěší, Cy cyklisté, Vo vodáci, Se senioři, Hi historie, Vl výlet vlakem z Prahy. **Wiki:** odkaz na cs Wikipedii [E], pokud jsem ho viděl ve výsledcích hledání; **Q-ID** je číslo Wikidata z Commons (`wikibase_item` u kategorie) [V], stránku Wikidata jsem číst nemohl (`https://www.wikidata.org/wiki/Q…`). **Commons:** název kategorie na `commons.wikimedia.org/wiki/Category:…`, počet souborů přímo v kategorii (podkategorie nejsou započteny) a licence ze vzorku tří souborů [V]. Věta "proč jít" je moje redakční zhodnocení, ne ověřený údaj.

| # | Místo | Obec | Skupiny | Proč jít | Wiki / Q-ID | Commons kategorie (soubory; licence vzorku) |
|---|---|---|---|---|---|---|
| 1 | Hrad Karlštejn | Karlštejn | Hi Ro Vl | Nejznámější hrad země, od nádraží pěšky | [cs](https://cs.wikipedia.org/wiki/Karl%C5%A1tejn_(hrad)) Q266698 | `Karlštejn (castle)` (37; CC BY-SA 4.0, volné dílo) |
| 2 | Hrad Točník | Točník | Hi Pě | Obří zřícenina na kopci nad Žebrákem | [cs](https://cs.wikipedia.org/wiki/To%C4%8Dn%C3%ADk_(hrad)) Q1014274 | `Castle Točník` (207; CC BY-SA 4.0) |
| 3 | Hrad Žebrák | Žebrák | Hi Pě | Zřícenina propojená stezkou s Točníkem | [cs](https://cs.wikipedia.org/wiki/%C5%BDebr%C3%A1k_(hrad)) Q695042 | `Castle Žebrák` (109; CC BY-SA 4.0) |
| 4 | Nový zámek Hořovice | Hořovice | Hi Se Vl | Barokní zámek s parkem u nádraží | Q1171063 | `Nový zámek Hořovice` (36; CC BY-SA 3.0/4.0) |
| 5 | Starý zámek Hořovice | Hořovice | Hi Se | Renesanční zámek s expozicemi | Q12020496 | `Starý zámek Hořovice` (18; CC BY-SA 4.0, CC BY 4.0) |
| 6 | Klášter Svatý Jan pod Skalou | Svatý Jan pod Skalou | Hi Pě | Klášter ve skalách, cíl Svatojánského okruhu | [cs](https://cs.wikipedia.org/wiki/Kl%C3%A1%C5%A1ter_Svat%C3%BD_Jan_pod_Skalou) Q12029523 | `Monastery in Svatý Jan pod Skalou` (77; CC BY-SA 4.0) |
| 7 | Tetínský zámek a kostely | Tetín | Hi Pě | Legendy svaté Ludmily, vyhlídky nad Berounkou | [cs](https://cs.wikipedia.org/wiki/Tet%C3%ADn_(z%C3%A1mek)) Q31147085 | `Tetín Castle` (17; CC BY-SA 4.0) |
| 8 | Tetínské vyhlídky | Tetín | Pě | Krátká procházka s výhledem na údolí | Q109683629 | `Tetínské vyhlídky` (4; CC BY-SA 4.0) |
| 9 | Zámek Liteň | Liteň | Hi Se | Zámek s parkem a oborou | [cs](https://cs.wikipedia.org/wiki/Lite%C5%88_(z%C3%A1mek)) Q12033677 | `Zámek Liteň` (29; CC BY-SA 4.0) |
| 10 | Zámek Nižbor | Nižbor | Hi Se | Zámek nad Berounkou, u sklárny | [cs](https://cs.wikipedia.org/wiki/Ni%C5%BEbor_(z%C3%A1mek)) Q14971223 | `Nižbor Castle` (121; CC BY-SA 4.0) |
| 11 | Sklárna Nižbor (Rückl) | Nižbor | Ro Se | Sklářská dílna, prohlídky a prodejna | Q3506499 | `Sklárna Nižbor` (38; CC BY-SA 4.0) |
| 12 | Zámek Lochovice | Lochovice | Hi | Zámek v údolí Lochovického potoka | [cs](https://cs.wikipedia.org/wiki/Lochovice_(z%C3%A1mek)) Q35823372 | `Lochovice (castle)` (1; CC BY 3.0), málo fotek |
| 13 | Klášter Zaječov (Svatá Dobrotivá) | Zaječov | Hi Se Pě | Barokní augustiniánský klášter v Brdech | Q12029525 | `Augustinian monastery in Zaječov` (38; CC BY-SA 4.0) |
| 14 | Koněpruské jeskyně | Koněprusy | Ro Pě Hi | Největší jeskynní systém Českého krasu, prohlídka 50 až 60 min (kolo 1, [N] aktuálnost cen) | [cs](https://cs.wikipedia.org/wiki/Kon%C4%9Bprusk%C3%A9_jeskyn%C4%9B) Q3890135 | `Koněpruské jeskyně` (49; CC0) |
| 15 | Zlatý kůň | Koněprusy | Pě Ro | Vrch nad jeskyní s lomem a výhledem | [cs](https://cs.wikipedia.org/wiki/Zlat%C3%BD_k%C5%AF%C5%88) Q10861062 | `Zlatý kůň` (63; CC BY-SA 4.0) |
| 16 | Čertovy schody (lomy) | okolí Koněprus a Suchomast [N přesná obec] | Pě | Zatopené lomy a skalní stupně | Q14912321 | `Čertovy schody` (130; CC BY-SA 4.0) |
| 17 | Velká Amerika | Mořina [z paměti, N] | Pě Ro | Zatopený lom, "český Grand Canyon" | [cs](https://cs.wikipedia.org/wiki/Amerika_(v%C3%A1pencov%C3%A9_lomy)) Q7919095 | `Velká Amerika` (169; CC BY-SA 4.0) |
| 18 | Kotýz | Koněprusy | Pě | Vápencový vrch a národní přírodní památka | [cs](https://cs.wikipedia.org/wiki/Kot%C3%BDz) Q11083875 | `Kotýz` (29; CC BY-SA 3.0/4.0) |
| 19 | NPR Koda | Tetín, Srbsko [N přesné rozdělení] | Pě Ro | Chráněné území s jeskyní Koda | [cs](https://cs.wikipedia.org/wiki/Koda_(n%C3%A1rodn%C3%AD_p%C5%99%C3%ADrodn%C3%AD_rezervace)) Q8546806 | `Koda (national nature reserve)` (41; CC BY-SA 4.0) |
| 20 | Kodská jeskyně | Tetín, Srbsko [N] | Pě Ro | Malá jeskyně u červené trasy | Q30321741 | `Kodská jeskyně` (19; CC BY-SA 4.0) |
| 21 | Geologická naučná stezka záp. části Českého krasu | Tetín, Srbsko [N] | Pě Ro | Panely o geologii, kolem Kody | Q64961408 | `Geologická naučná stezka západní části Českého krasu` (8; CC BY-SA 3.0/4.0) |
| 22 | Naučná stezka Svatojánský okruh | Svatý Jan pod Skalou | Pě Ro | Okruh přírodou ke klášteru | Q64961410 | `Naučná stezka Svatojánský okruh` (11; CC BY-SA 3.0) |
| 23 | Naučná stezka SPR Karlštejn | Karlštejn | Pě Ro | Stezka v rezervaci u hradu | Q64961411 | `Naučná stezka SPR Karlštejn` (13; CC BY-SA 3.0) |
| 24 | Naučná stezka Liteň | Liteň | Pě Cy Ro | Stezka obecním lesem s rybníky | Q55273772 | `Naučná stezka Liteň` (6 + 8 podkategorií; CC BY-SA 4.0) |
| 25 | Svatojánské proudy | Svatý Jan pod Skalou, Srbsko [N] | Vo Pě | Proslulé peřeje na Berounce | Q12057341 | `Svatojánské proudy` (8; CC BY-SA 3.0, volné dílo) |
| 26 | Řeka Berounka (vodácká trasa Beroun až Srbsko) | více obcí | Vo Cy | Hlavní vodácká trasa regionu; cyklistika po březích | Q9175805 | `Berounka` (16 + 16 podkategorií; CC BY-SA 4.0) |
| 27 | Muzeum Českého krasu | Beroun | Se Hi Ro | Geologie, archeologie, Geopark Barrandien; Út až So 9 až 17, vstupné 80 Kč [V na jeho webu] | [cs](https://cs.wikipedia.org/wiki/Muzeum_%C4%8Cesk%C3%A9ho_krasu) Q55376168 | `Muzeum Českého krasu Beroun` (19; CC BY-SA 4.0) |
| 28 | Geopark Barrandien (expozice muzea) | Beroun | Ro Se | Venkovní expozice, duben až říjen | Q28846513 | `Geopark Barrandien (Muzeum Českého krasu)` (2) |
| 29 | Plzeňská (Horní) brána | Beroun | Se Hi | Městská brána s expozicí muzea | [cs](https://cs.wikipedia.org/wiki/Plze%C5%88sk%C3%A1_br%C3%A1na_(Beroun)) Q96584251 | `Plzeňská brána` (59; CC BY-SA 4.0) |
| 30 | Pražská brána | Beroun | Se Hi | Druhá historická brána, okruh po památkách | Q96584270 | `Pražská brána (Beroun)` (47; CC BY-SA 4.0) |
| 31 | Husovo náměstí, centrum Beroun | Beroun | Se Hi | Náměstí s infocentrem, muzeem, pamětihodnostmi | Q43620434 | `Husovo náměstí (Beroun)` (125; CC BY-SA 4.0) |
| 32 | Rozhledna Městská hora | Beroun | Pě Ro Se | Nejblíže městu, výhled na Beroun | [cs](https://cs.wikipedia.org/wiki/M%C4%9Bstsk%C3%A1_hora_(rozhledna)) Q15712584 | `Lookout tower Městská hora in Beroun` (37; CC BY-SA 4.0) |
| 33 | Cyklověž (Bike Tower) | Beroun | Cy | Zázemí pro kola u nádraží | Q129024278 | `Bike tower in Beroun` (1; Free Art License), málo fotek |
| 34 | Nádraží Beroun | Beroun | Vl | Uzel linek S6, S7, S70, S60, S75, R26 | Q169029 | `Beroun (train station)` (85; CC BY-SA 4.0) |
| 35 | Nádraží Karlštejn | Karlštejn | Vl Cy | Cesta k hradu, linka S7 | Q1894796 | `Karlštejn (train station)` (274; CC BY-SA 4.0) |
| 36 | Nádraží Srbsko | Srbsko | Vl Vo Pě | Start Svatojánského okruhu a Kody, linka S7 | Q2466438 | `Srbsko (train station)` (25; CC BY-SA 4.0) |
| 37 | Nádraží Zadní Třebaň | Zadní Třebaň | Vl Vo Cy | Linka S7, vodáci a cyklisté | Q2703262 | `Zadní Třebaň (train station)` (41; CC BY-SA 4.0) |
| 38 | Nádraží Králův Dvůr | Králův Dvůr | Vl Cy | Linka S70, výchozí bod cyklistů | Q2621801 | `Králův Dvůr (train station)` (45; CC BY 4.0) |
| 39 | Nádraží Hořovice | Hořovice | Vl Se | Linka S70, u zámku | Q1854987 | `Hořovice (train station)` (17; CC BY-SA 4.0) |
| 40 | Malodráha Králův Dvůr–Beroun–Koněprusy | Králův Dvůr, Koněprusy | Hi Cy [N dnešní využití] | Historická trať k jeskyním | Q13365683 | `Malodráha Králův Dvůr–Beroun–Koněprusy` (3; CC BY 3.0, volné dílo) |
| 41 | Muzeum Hořovicka | Hořovice | Se Ro | Regionální muzeum, sezónní | (bez Q-ID) | `Muzeum Hořovicka` (2, nevzorkováno), málo fotek |
| 42 | Městské muzeum Žebrák | Žebrák | Se Hi | Sezónně, víkendy duben až říjen, vstupné 60 Kč [V] | [N] | **žádná kategorie nenalezena** |
| 43 | Aquapark Tipsport Laguna | Beroun | Ro | Bazén, skluzavky, wellness; otevírací doba [V] na tipsportlaguna.cz | [N] | **žádná kategorie nenalezena** |
| 44 | Městské kino a Letní kino Beroun | Beroun | Se Ro | Provoz MKC | [N] | **nezkoumáno, nenalezeno** |
| 45 | Muzeum berounské keramiky | Beroun | Se Ro | Provoz MKC | [N] | **nezkoumáno, nenalezeno** |

Další místa bez Commons kategorie (nenalezena hledáním): Motýlí dům Papilonia (Karlštejn) a cyklostezka podél Berounky (údaj o trase jen z OSM, [N]). Obě patří do průvodce, ale s fotografiemi z Commons nepočítat.

**Počty:** 45 položek, všechny v obcích z ověřeného seznamu 85 [V]; u pěti, kde je obec označena [N], je přesné přiřazení podle katastru nejisté, ale kandidátní obce v seznamu leží. **Kategorii s fotografiemi na Commons má 41 položek** (č. 1 až 41). U **39** z nich (všechny kromě č. 28 a 41) jsem přečetl licenci u vzorku tří souborů. Slabé kategorie (1 až 3 soubory): č. 12 Lochovice, 28 Geopark, 33 Cyklověž, 40 Malodráha, 41 Muzeum Hořovicka; zbylých 36 má aspoň čtyři soubory. Bez fotografií jsou č. 42 až 45 a mimo číslování Papilonia a cyklostezka podél Berounky.

**Pokrytí skupin (počet položek, jedna položka může patřit do více skupin):** rodiny s dětmi 18, pěší 20, cyklisté 7, vodáci 4, senioři 17, historie 18, výlet vlakem z Prahy 8. Nejslabší jsou cyklisté (chybí ověřená trasa) a vodáci (chybí půjčovny a přístaviště); pro ně doplnit z OSM [N].

### 5.3 Poznámky k fotografiím a licencím

- Všechny nalezené vzorky měly licenci CC0, CC BY 3.0/4.0, CC BY-SA 3.0/4.0, volné dílo nebo Free Art License [V]. U CC BY a CC BY-SA je nutné uvést autora a licenci a odkázat na soubor; BY-SA se vztahuje na úpravy fotografie, ne na kód aplikace [obecná znalost, N]. Licence se zjišťuje u každého souboru zvlášť (vzorek tří souborů neruší tuto povinnost).
- Mnoho fotografií je od jednoho autora s číslovanými názvy souborů (série CC BY-SA 4.0); pro demo je výhodné, že uvedení autora je jednotné.
- Wikipedie je pod CC BY-SA a Wikidata pod CC0 (obecná znalost, na stránkách jsem to nečetl) [N].

### 5.4 Další zdroje pro průvodce

- **Návštěvnická karta Berounska** a stránka `https://www.kudyznudy.cz/aktivity/navstevnicka-karta-berounsko` [E]. Muzeum a infocentrum uvádějí slevu s kartou [V]. Podmínky převzetí seznamu partnerů a cena karty [N].
- **Berounsko.net**: aquapark `https://www.berounsko.net/aktivity/aquapark-broun-tipsport-laguna/` [E].
- **Infocentrum** `https://infocentrumberoun.cz/`: Pro turisty (Turistické zajímavosti, Ubytování, Gastronomie, Tipy na výlety, Doprava), Kalendář akcí, Prodej vstupenek, v angličtině; odkazuje na aplikace Skryté příběhy, EasyPark, NextBike, SmartGuide a PID Lítačka [V]. RSS nenalezeno.

---

## 6. Kapitola 2: Doprava

### 6.1 PID: vlaky a autobusy v Berouně [V z pid.cz]

| Linka | Trasa | Stav |
|---|---|---|
| S6 | Praha-Smíchov, Hlubočepy, Holyně, Řeporyje, Zbuzany, Jinočany, Rudná u Prahy, Nučice, Loděnice, Vráž u Berouna, **Beroun-Závodí** | [V] (`pid.cz/?s=S6&line_cid=1006`) |
| S7 | Praha hl.n., Smíchov, Radotín, Černošice, Dobřichovice, Řevnice, **Zadní Třebaň, Karlštejn, Srbsko, Beroun** | [V] (`pid.cz/?s=S7&line_cid=1007`) |
| S70 | **Beroun, Králův Dvůr, Králův Dvůr-Popovice, Zdice, Stašov, Praskolesy, Hořovice, Cerhovice**, Kařez | [V] (`pid.cz/?s=S70&line_cid=1070`) |
| S60 | Beroun až Strakonice (přes Březnici, Blatnou) | [V] (jen z přehledu linek `pid.cz/jizdni-rady-podle-linek/zeleznice/`) |
| S75 | Beroun až Rakovník | [V] (jen z přehledu) |
| R26 | Praha až České Budějovice přes Beroun, Písek | [V] (jen z přehledu) |
| T6, T7 | turistické vlaky (Brdy, Rakovnický rychlík) | [V] zmíněno v přehledu |
| MHD Beroun 861, 862 | okruhy od autobusového nádraží (861: Obchodní, sídliště, Jungmannova, Plzeňská brána, Wagnerovo nám., Hlinky; 862: Zahořanská, Bezručova, Wagnerovo nám., Na Parkáně), provozovatel Arriva Střední Čechy, od 1. 4. 2022, ve všední dny | [V] (`pid.cz/nove-linky-mhd-v-beroune-od-01-04-2022/`) |
| Další linky pro Beroun | 380, 425, 630, 631, 633, 637, 638 (stav 2022, trasy nečteny) | [V] seznam, [N] trasy a stav 2026 |

Zbývá si ověřit, že `stops.txt` a `routes.txt` v GTFS tyto linky skutečně obsahují. Soubor jsem nestahoval (host `data.pid.cz` je z prostředí nedostupný) [N]. Protože stránka PID uvádí GTFS jako data "všech linek PID" a linky 861 a 862 jsou označeny jako nové linky PID, je to velmi pravděpodobné. Zahrnutí Berounska, Hořovicka a Rožmitálska do PID oznamuje stránka s titulkem "Od neděle 13. prosince budou do systému PID zahrnuty oblasti Berounska, Hořovicka a Rožmitálska" [E, rok neověřen, podle dne v týdnu 2020].

### 6.2 GTFS PID [V, `pid.cz/o-systemu/opendata/`]

`https://data.pid.cz/PID_GTFS.zip`; 14 dní dopředu; generování denně kolem 4:00 až 4:30; CC BY 4.0 pro data stažená přímo z webu (uvést autora a změny); "preview" bez záruky, soubory mohou být bez varování smazány nebo přesunuty; část polí chybí kvůli přísnějším licencím; pro systematické použití opendata@pid.cz (organizační adresa PID).

### 6.3 Golemio API

- **Co jsem ověřil [V]:** adresa má tvar `https://api.golemio.cz/{verze}/{route}`; přístup přes JWT nebo vygenerovaný API klíč; registrace zdarma na `https://api.golemio.cz/api-keys` po ověření e-mailu (`operator-ict.gitlab.io/golemio/documentation/en/open-data-api/`). Knihovna třetí strany ukazuje verzi `https://api.golemio.cz/v2` a metody pro GTFS stops, trips, stop times, polohy vozidel a parkoviště (`github.com/Mistrfilda/pid-api`) [V].
- **Koncové body:** PID uvádí dokumentaci polohy vozidel a zpoždění na `https://api.golemio.cz/v2/pid/docs/openapi/` s operací `get_vehiclepositions` (sekce "RealTime Vehicle Positions") [V odkazu na stránce PID]; příklad odjezdové tabule (projekt PID led-board) používá sekci "PID Departure Boards" téže dokumentace s parametry `aswIds`, `limit`, `minutesAfter`, `filter`, `skip` [V]. Přesné cesty ostatních koncových bodů z čteného obsahu nevyčtu, proto je neuvádím [N].
- **Limity a podmínky použití:** nenašel jsem je na žádné z přečtených stránek (dokumentace Golemio, PID opendata, README knihovny, led-board). Nepodařilo se ověřit; zkoušel jsem dokumentaci, stránku PID, dva repozitáře a tři vyhledávání. Stránka `pid.cz/zis-podminky/` se týká jiného systému (zastávková tabla, minimálně 15 s mezi dotazy, URL jsou důvěrné) a na Golemio nelze přenášet [V]. Pro demo doporučuji počítat s malým počtem dotazů a dotázat se PID na limity.
- Stránka GitHub issue o licenci realtime dat (`github.com/malcoolm/pidtracker/issues/39`) [E] se mi nepodařilo načíst (limit služby).

### 6.4 Zpoždění vlaků

Správa železnic má dvě webové stránky s polohami osobních vlaků, ale "odmítá poskytnout pořádné API" a historická data o zpožděních nezveřejňuje; k aplikacím třetích stran (RtCollect/RtView) je zmiňováno scrapování; ČD slidy nejmenují [V, přednáška FOSDEM 2026, `archive.fosdem.org/2026/events/attachments/R3EF8T-czech-transport-data/slides/266999/slides_hmq8mfu.pdf`]. Závěr: **otevřená data o zpoždění vlaků nejsou**; použít jen PID realtime pro linky PID (zda Golemio zahrnuje i vlaky, [N]).

### 6.5 Uzavírky: NDIC a dopravniinfo

Podle metodiky ministerstva dopravy [V]: data NDIC jsou hlavně XML ve formátu DDR (verze 3) a DATEX II (profil "restrictions-cs" pro uzavírky a omezení); doručují se HTTP POST na adresu odběratele ("push"), bez vestavěného ověření, volitelně HTTPS; odběratel hledá zdroje v registru `registr.dopravniinfo.cz` nebo `kamelot.io`, kontaktuje poskytovatele a uzavře smlouvu (poplatky volitelné), vzorek dat si otestuje předem; adresy koncových bodů jsou u každého zdroje zvlášť; podmínky NDIC a ceny nejsou na stránce. Závěr: pro demo to není volné API. `dopravniinfo.cz` nabízí RSS pro oblast (kolo 1) [E]. Uzavírky v Berouně: stránka města `…/dopravni-omezeni/` se nepodařila načíst (kolo 1) [N].

### 6.6 Parkování v Berouně

Žádná otevřená data o zónách, parkovištích ani obsazenosti jsem nenašel [N]. Existují vyhlášky ve Sbírce právních předpisů územních samosprávných celků (`sbirkapp.gov.cz`, výsledky hledání o Berouně [E]; text se WebFetchem načetl jen jako binární data, obsah [N]). Starý článek z roku 2010 (e15) zmiňuje modré zóny na ulicích Karly Machové a České a nádražní parkoviště s 180 místy [V, zastaralé]; nepoužívat jako aktuální. Infocentrum odkazuje na EasyPark a NextBike [V]. Obsazenost: žádný senzorový ani otevřený zdroj [N].

---

## 7. Kapitola 3: Mapy a místa

- **OpenStreetMap, licence [V]:** ODbL od OSMF. Povinnosti: uvést zásluhy OpenStreetMap (zobrazit upozornění o původu) a dát najevo, že data jsou k dispozici pod ODbL, např. odkazem na stránku copyright (`openstreetmap.org/copyright`); dílo odvozené z dat lze šířit jen pod stejnou licencí. Přesné znění zásluh stránka neuvádí, odkazuje na Attribution Guidelines OSMF. Běžně se používá "© přispěvatelé OpenStreetMap" (obecná znalost, [N] na stránce).
- **Overpass API [V, wiki OSM]:** hlavní veřejný server overpass-api.de je "jen pro komunitu OSM", pro jednorázové ruční dotazy a pravidelné kontrolní skripty, komerční a webové použití se nedoporučuje. Wiki doporučuje vlastní server, komerčního poskytovatele nebo regionální extrakty z Geofabriku zpracované nástrojem osmium. Čísla denních limitů tam nejsou. Pro demo: neodkazovat živě na veřejný Overpass, stáhnout výřez předem.
- **Geofabrik [V]:** `czech-republic-latest.osm.pbf` 911 MB; kraje po jednom, **Středočeský kraj včetně Prahy 174 MB**; aktualizace denně; ODbL 1.0; veřejné soubory neobsahují jména uživatelů.
- **Hranice a identifikátory:** OSM relace města Beroun 442333 (wikidata Q827041) a okresu 442335 (kolo 1).
- **Mapy.com API [V, `developer.mapy.com/pricing/` a `/terms-and-conditions/`]:** tarif Basic zdarma 250 000 kreditů měsíčně; tarif Extended 10 000 000 kreditů zdarma pro veřejně přístupné bezplatné projekty při splnění podmínek (jen data Mapy.com, logo a copyright, zapsání do katalogu referenčních projektů, roční čestné prohlášení); nad limit 1,60 Kč za 1 000 kreditů bez DPH (slevy nad 5 milionů). Cena volání: dlaždice 1 kredit, geokódování a vyhledávání 4, plánování trasy 4, statická mapa 4, výška 4. **Zakázáno ukládat nebo předem cachovat dlaždice a výsledky, scrapovat a exportovat.** Logo a copyright musí být vidět; cizí klíče zakázány. Pro demo platí: dostačuje bezplatný tarif, ale offline uložená mapa nesmí být z Mapy.com.
- **ČÚZK [V]:** od 1. 7. 2023 zdarma ZABAGED, ortofoto ČR, státní mapová díla, geografické názvy a bodová pole; RÚIAN od roku 2012, katastrální mapa od 1. 1. 2014; vše pod **CC BY 4.0**. Povinnosti: zachovat upozornění na autorská práva, odkaz na licenci a vyloučení odpovědnosti, uvést změny; u tištěných výstupů a prohlížecích služeb uvést zdroj jako **"ČÚZK, [rok]"**. Stránky `cuzk.gov.cz/Predpisy/Podminky-poskytovani-prostor-dat-a-sitovych-sluzeb/Podminky-poskytovani-prostorovych-dat-CUZK.aspx` a `…/Otevrena-data-zakladni-informace.aspx`. Odkazy: RÚIAN `https://www.cuzk.gov.cz/ruian/RUIAN.aspx`, stahování `https://atom.cuzk.gov.cz/`; adresní místa v CSV (kolo 1) [V]. Zvláštní službu ortofoto (WMS) jsem neověřil [N].
- **OpenChargeMap [V částečně]:** uživatelská data jsou pod CC BY 4.0, data převzatá od třetích stran zůstávají majetkem poskytovatele; aplikace musí zobrazit atribuci poskytovatele dat včetně licence; projekt se označuje jako nekomerční a neziskový. Základní adresa referenčních dat `https://api.openchargemap.io/v3/referencedata/` [V]; komunitní příspěvek říká, že klíč je povinný (kolo 2, [E]). Stránka s dokumentací API (`openchargemap.org/develop/api`) se nenačetla a přesný koncový bod pro vyhledávání, parametry a limity [N].
- **Evidence MPO [V částečně]:** MPO vede evidenci čerpacích a dobíjecích stanic podle zákona o pohonných hmotách (zřejmě 311/2006 Sb.); veřejně přístupné stanice zveřejňuje jako seznam, zbytek evidence je neveřejný (`portal.gov.cz/sluzby-vs/evidence-cerpacich-a-dobijecich-stanic-a-vydejnich-jednotek-S1232`). Soubor je na stránce MPO `mpo.gov.cz/cz/energetika/statistika/statistika-a-evidence-cerpacich-a-dobijecich-stanic/` [E, robots zabránily čtení]; seznam z 18. 9. 2026 je zmíněn v titulku zprávy na kurzy.cz [E]. Formát a licence [N].
- **Wikimedia Commons a Wikidata:** viz kapitola 5. Kategorie okresu: `Category:Beroun District` existuje (24 podkategorií, např. Municipalities in Beroun District, Nature, Structures, Transport) [V]. Wikidata: město Q827041 (z OSM).

---

## 8. Kapitola 4: Peníze a rozhodování města

- **Hlídač státu: přesně, co vyžaduje [V, `https://www.hlidacstatu.cz/news/licence`, platné od 8. 11. 2026, uložená kopie 14. 12. 2026].**
  - Licence: **CC BY 4.0**, poskytovatel Hlídač státu z. ú.; sdílení a úpravy včetně komerčních. Dříve CC BY 3.0 CZ (do 7. 11. 2026).
  - Uvedení zdroje: web a aplikace "Zdroj: Hlídač státu" s odkazem na zdrojovou stránku; tisk, TV, rozhlas "Zdroj: Hlídač státu (hlidacstatu.cz)"; upravená data např. "Zdroj: Hlídač státu, vlastní výpočet".
  - **Držitelé API klíče** se zavazují uvádět zdroj u každé položky získané přes API nebo MCP server, i u jednotlivých položek a bez ohledu na ochranu právy; každý záznam z API obsahuje odkaz pro uvedení zdroje. Bez uvedení zdroje lze data použít jen v placeném tarifu "Neomezená licence".
  - **Sankce:** nenapravené porušení do 30 dnů od písemné výzvy znamená smluvní pokutu **600 000 Kč** za každý nenapravený případ (dvojnásobek ročního poplatku tarifu bez DPH); klíč může být omezen nebo zablokován; zaplacením pokuty povinnost uvést zdroj nezaniká.
  - Osobní údaje: licence nedává právo zpracovávat osobní údaje z veřejných rejstříků; příjemce je samostatný správce a odpovídá za GDPR.
  - Mimo licenci: analýzy IT cen (WatchdogAnalytics), dokumenty třetích stran (např. texty smluv), název a logo Hlídače.
  - **Důsledek pro AI asistenta:** každá odpověď, která použije údaj z API, musí obsahovat "Zdroj: Hlídač státu" s odkazem. Profil města (IČO 00233129): `https://www.hlidacstatu.cz/subjekt/00233129` a podstránky smluv a dotací [E].
- **Registr smluv [V, `smlouvy.gov.cz/stranka/otevrena-data`]:** měsíční XML výpisy `dump_RRRR_MM.xml` v adresáři `https://data.smlouvy.gov.cz/`, index `index.xml` (měsíc, hash, velikost, čas, příznak dokončení, URL); aktuální měsíc se generuje denně, předchozí se uzavírá 1. dne dalšího měsíce, zpětné změny možné; schémata `dump_index.xsd` a `dump_mesice.xsd`; příloh jsou jen názvy, hashe a odkazy. Licenci stránka neuvádí, metadata se považují za otevřená data; obsahují osobní údaje, příjemce se stává správcem a musí mazat později znepřístupněná data. Popis rozhraní `smlouvy.gov.cz/stranka/popis-aplikacniho-rozhrani-isrs` [E].
- **Monitor státní pokladny [V částečně]:** otevřený kanál `https://monitor.statnipokladna.gov.cz/api/opendata/rss` (RSS 2.0) oznamuje datové sady: registr dotací (RED) 2015 až 2026, FIN 2-12 M (výkaz obcí a krajů, měsíčně, naposledy 10/2026), FIN 1-12 OSS a SF, rozvahy a výkazy zisku a ztráty, návrh rozpočtu 2027. Katalog: `https://monitor.statnipokladna.gov.cz/datovy-katalog/open-data`. Přímé odkazy na soubory a licence kanál neuvádí [V]. Konkrétní rozpočet Berouna jsem neověřoval [N].
- **Profil zadavatele [V]:** `https://zakazky.mesto-beroun.cz/` (E-ZAK 5, provozovatel QCM, s.r.o.); "Probíhající veřejné zakázky" 9 (nejnovější zahájena 22. 10. 2026, uložená kopie 14. 12. 2026); stránky `contract_index.html`, `contract_search.html`, `profile_index.html`, dokumenty `document_NNN`. Exportní odkaz (RSS, XML) na stránce není. Samostatný robots.txt tohoto hostitele jsem nečetl [N]. Pozn.: robots.txt webu města zakazuje své stránky o zakázkách; tento portál je jiný hostitel.
- **Usnesení rady a zastupitelstva [V]:** `https://www.mesto-beroun.cz/mesto-a-urad/rada-a-zastupitelstvo-mesta/usneseni/`; každé usnesení samostatný PDF, 735 položek na 37 stranách po 20, u každé velikost, počet stažení a datum nahrání; filtr podle orgánu (rada, zastupitelstvo) a hledání, filtr podle roku není; nejnovější: usnesení 2. schůze Rady města 9. 12. 2026 nahráno 11. 12. 2026 (stránka aktualizována 14. 12. 2026). Postranní nabídka: Podklady pro radní a zastupitele, Videopřenosy (on-line, archiv), Zápisy ZM a RM, Zápisy komisí a výborů. Podklady jsou v robots.txt zakázány.
- **Úřední deska a otevřená data [V a N]:** Beroun je obec s rozšířenou působností (ORP Beroun, `csu.gov.cz/stc/2102_so_orp_beroun` [E]). Podle novely zákona 106/1999 Sb. (zákon 261/2021 Sb.), § 5a odst. 3, musí takové úřady od 1. 2. 2022 zveřejňovat jako otevřená data metadata informací na úřední desce i metadata samotné desky, podle otevřené formální normy "Úřední deska" ve verzi z 20. 7. 2021 a zapsat sady do Národního katalogu otevřených dat [V, `data.gov.cz/články/nové-povinnosti-pro-obce-…`]. **Sadu města Beroun jsem v katalogu ani napodruhé nenašel** [N]: hledání v `data.gov.cz` dalo jen jiné úřady (vzor SFDI, JSON-LD, OFN verze 2021-07-20), přímý dotaz na adresu poskytovatele s IČO 00233129 skončil chybou serveru. Úřední deska na webu města žádný odkaz na otevřená data neobsahuje [V]. Doporučení: zeptat se města na adresu distribuce.
- **Vyhlášky:** `sbirkapp.gov.cz` [E], obsah [N].

---

## 9. Kapitola 5: Rejstříky pro adresář

- **ARES [V, technická dokumentace MF v1.40]:** základ `https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/`; Swagger `https://ares.gov.cz/swagger-ui/`; služba `ekonomicke-subjekty` s dotazem podle IČO (GET) a vyhledáváním (POST `vyhledat`, povinné `start` a `pocet`, filtr IČO až 100 hodnot); jen GET a POST; autentizace v čtené části není popsána (uvedeny jen chyby 401 a 403); zdroje dat VR, RES, RŽP, ROS, NRPZS, RCNS, RPSH, CEÚ, RŠ, SZR a RÚIAN adresy. Zda filtr podporuje obec nebo CZ-NACE, nebylo ve čtené části dokumentu vidět (kódy jsou jen ve výstupu) [N]; rozsah a limity počtu [N]. Pro adresář brát jen názvy institucí a funkční kontakty, ne jména osob.
- **Rejstřík škol a školských zařízení (MŠMT) [V částečně]:** podmínky užití otevřených dat na `rejstriky.msmt.cz/opendata/metadata/Podminky-uziti-OD.pdf`: data nejsou chráněným dílem, lze je kopírovat, šířit a komerčně využívat; nutno uvést MŠMT jako zdroj (bez naznačování, že MŠMT dílo schvaluje), nezměnit význam dat a přidat tyto podmínky při dalším šíření; bez záruky přesnosti. Portál dat `https://data.msmt.cz/` [V jako jediný odkaz na stránce]. Adresy souborů pro Beroun [N].
- **Národní registr poskytovatelů zdravotních služeb (NRPZS) [V, popis datové sady]:** místa poskytování zdravotních služeb, asi 40 000 záznamů, 49 atributů (adresa, obec, okres, ORP, obor péče, forma péče, GPS, kód RÚIAN, IČO poskytovatele, kontakty, odpovědný lékař), CSV asi 27 MB, aktualizace měsíčně; licence na stránce neuvedena; adresa stažení `http://www.nzip.cz/data/1823-nrpzs-mista-poskytovani-zdravotnich-sluzeb-otevrena-data`. Pozor na pole odpovědný lékař (osobní údaj): nepřebírat.
- **SÚKL, lékárny [V částečně]:** `https://opendata.sukl.gov.cz/` nabízí pět sad včetně "Seznam schválených lékáren" s datovým rozhraním; formát, adresy souborů, licence a obsah adres [N] (odkazy na "Katalog otevřených dat" a "Podmínky užití" jsem nečetl).
- **Spolky [V částečně]:** otevřená data Veřejného rejstříku (`dataor.justice.cz`, příručka z roku 2019): sady podle právní formy včetně spolku a pobočného spolku (název, sídlo, IČO, účel, statutární orgán), filtry podle soudu, právní formy a období, formáty CSV a XML (též gzip), výpis úplný nebo platný; licence a periodicita v čtené části nejsou; příručka je stará a konkrétní adresy souborů nejsou uvedeny [N]. Statutární orgán jsou jména osob, nepřebírat.
- **Sportovní kluby:** žádný společný otevřený zdroj nenalezen (sekce `/organizace/` na webu města je zakázána robotům); ruční seznam, spolky z rejstříku jako doplněk [N].

---

## 10. Kapitola 6: Městské organizace a kultura

| Organizace | Adresa | Co nabízí | Stav |
|---|---|---|---|
| Městské kulturní centrum Beroun (MKC) | `https://mkcberoun.cz/` (též `www.mkcberoun.cz`); Holandská 118, Beroun | Provozuje Galerii Holandský dům, KD Plzeňka (klubová scéna, Klub Kotelna, coworking), Letní scénu, Městskou galerii, Městské informační centrum, Městské kino a Muzeum berounské keramiky. Kalendář `/kalendar/` s filtrem podle místa a archivem, pravidelné akce, aktuality, kroužky a soubory. RSS, iCal ani export nezmíněn. | [V] |
| Městské kino Beroun | `http://www.kinoberoun.cz` | odkaz z webu MKC; obsah nečten | [E] |
| Muzeum berounské keramiky | `http://www.muzeumberounskekeramiky.cz` | odkaz z webu MKC; obsah nečten | [E] |
| Plzeňka HUB | `https://www.plzenkahub.cz/` | coworking v KD Plzeňka | [E] |
| Městské informační centrum | `https://infocentrumberoun.cz/`; Husovo nám. 69, pasáž Na Nové; tel. 311 654 321 | kalendář akcí, tipy na výlety, ubytování, gastronomie, doprava, suvenýry, prodej vstupenek; otevírací doba: květen až září Po až So 8:00 až 12:30 a 13:00 až 16:30, Ne a svátky 10:00 až 12:30 a 13:00 až 16:00; říjen až duben Po až Pá 8:00 až 12:30 a 13:00 až 16:30, So 8:00 až 12:00; zavřeno 24. 12. až 2. 1. RSS nenalezeno. | [V] |
| Městská knihovna Beroun | `https://www.knihovnaberoun.cz/`; U Kasáren 813 a tř. Míru 1280; tel. 774 802 808 | půjčování knih, e-knih, audioknih, deskových her a čteček, box na vrácení 24/7, tisk a kopírování, kalendář akcí (besedy, kvízy, dílny, výstavy), online katalog; zavřeno 22. 12. 2026 až 3. 1. 2027. RSS, iCal ani export nenalezeno; otevírací doba na přečtené stránce chyběla. | [V] |
| Muzeum Českého krasu | `http://muzeum-beroun.cz/`; Husovo nám. 87; tel. 601 374 246 | Út až So 9:00 až 12:00 a 12:45 až 17:00, Ne a svátky 10:00 až 12:00 a 12:45 až 17:00, Po zavřeno; vstupné 80 Kč základní, 55 snížené, rodinné 160; pobočky Geopark (duben až říjen), Horní (Plzeňská) brána, Městské muzeum Žebrák, Muzeum Hořovicka; **kalendář akcí, RSS `http://muzeum-beroun.cz/?feed=rss2` a iCal** (podle patičky). Sleva s návštěvnickou kartou. Zřizovatelem je Středočeský kraj (stránka kraje [E]). | [V] |
| Aquapark Tipsport Laguna | `https://www.tipsportlaguna.cz/`; provozovatel Berounská sportovní, a.s., Na Ostrově 900 | 25m bazén Po 14 až 22, Út až Pá 7 až 22, víkend 8 až 22; atrakce Po až Pá 14 až 21:30, víkend 10 až 21:30; nabídka: ceník, wellness a sauna, posilovna, zimní stadion, koupaliště. Kalendář akcí nebo export nenalezeny. Stránka s hodinami nese číslo dne bez data, aktuálnost prověřit. | [V] |
| Koupaliště na Velkém sídlišti | menu aquaparku nabízí položku "Koupaliště"; zprávy hovoří o uzavření a rekonstrukci | stav provozu [N] | [E] |
| Technické služby Beroun | **oficiální web se nepodařilo najít** (hledal jsem pod názvem a pod doménou tsberoun.cz: stránka se nenačetla; výsledky vrátily jen katalogy firem). Sběrný dvůr: Viničná 910 (areál AVE, kolo 1); AVE CZ provozovna Beroun `https://www.ave.cz/kontakt/stredocesky-kraj/provozovna-beroun` [E] | | [N] |
| Městská policie | `https://www.bezpecnyberoun.cz/mestska-policie/` (kolo 1) | obsah nečten | [E] |
| Berounsko (destinační agentura) | `https://www.berounsko.net/` | partneři, brožury, strategie DMO | [E] |

Poznámka: v adresáři `/organizace/` města je vše zakázáno robotům a WebFetch to potvrdil (robots_disallowed) [V]. Ceník sběrného dvora a otevírací doba (kolo 1) nebyly znovu ověřeny.

---

## 11. Mezery a čím je v demu nahradit

| Co demo potřebuje | Stav | Čím nahradit |
|---|---|---|
| Úřední deska jako otevřená data | zákonná povinnost od 2022, sada nenalezena [N] | RSS aktualit a ručně převzaté ukázky; otázka městu |
| Uzavírky v Berouně | NDIC jen smluvně [V] | ručně zadané ukázkové uzavírky |
| Zpoždění vlaků | nikdo je neotevřel [V] | PID Golemio pro linky PID, jinak ukázkový stav |
| Obsazenost parkování, sdílení parkování | žádná data [N] | ukázková data, zóny z vyhlášek |
| Nabíječky: aktuální obsazenost | OpenChargeMap je statický seznam | ukázková data, OSM a OCM pro polohy |
| Sousedské nabídky, hlášení závad, hlasování | neexistují | ukázková data |
| Spolky a sportovní kluby | jen rejstřík spolků [N] | ruční seznam pro Beroun |
| Svoz odpadu po adresách | jen text a XLSX stanovišť (kolo 1) | ukázkový kalendář podle ulic |
| Kalendář institucí strojově | jen muzeum (RSS, iCal) [V]; MKC, knihovna a infocentrum bez exportu [V] | převzít kalendář muzea, ostatní po dohodě |
| Cyklisté a vodáci | málo ověřených míst | OSM trasy, půjčovny dohledat [N] |
| Fotografie k Papilonii, aquaparku, kinu, keramice | na Commons nejsou | vlastní fotografie nebo souhlas provozovatele |
| Technické služby, bazén (koupaliště) | oficiální web nenalezen | odkaz na web města |

---

## 12. Stále neověřeno

- Zda `stops.txt` a `routes.txt` v GTFS PID obsahují berounské zastávky a linky 861, 862, 380, 425, 630, 631, 633, 637, 638 (soubor se nestahoval; pravděpodobné).
- Golemio: limity, podmínky použití, přesné cesty koncových bodů (kromě `get_vehiclepositions` a sekce odjezdových tabulí), zda polohy zahrnují vlaky.
- Existence datové sady "Úřední deska města Beroun" v NKOD (zákonná povinnost ano, sada nenalezena).
- Stránka `zakazky.mesto-beroun.cz` robots; stránky města o dopravním omezení; parkovací vyhlášky (binární odpověď); obsah ortofoto služeb ČÚZK.
- OpenChargeMap: koncový bod, limity (stránka dokumentace nenačtena); evidence MPO: formát a licence (robots).
- ARES: filtr podle obce nebo oboru, limity; SÚKL: obsah a licence sady lékáren; NRPZS licence; rejstřík škol: adresy souborů; spolky: aktuální adresy a licence.
- Přesná obec u Čertových schodů, Velké Ameriky, Kody, Kodské jeskyně, geologické stezky a Svatojánských proudů (leží v obcích ze seznamu 85, ale přesné přiřazení podle katastru nezjištěno).
- Wikipedie a Wikidata: odkazy a Q-ID jsou [E], obsah stránek nečten; licence Wikipedie a Wikidata z obecné znalosti.
- Wikipedie cs (výpis okresu), ČSÚ tabulka obcí: nečteno.
- Weby technických služeb a koupaliště; kino a keramika (obsah); knihovna: otevírací doba a export.
- Návštěvnická karta Berounska: cena, seznam partnerů pro převzetí, podmínky (kolo 2).
- Doslovné znění robots.txt města (jen parafráze nástroje); aktuálnost cen a otevírací doby Koněpruských jeskyní a hradu Karlštejn (kolo 1).
- Zda jsou položky 42 až 45 a Papilonia vůbec bez fotografií v jiných kategoriích Commons (hledání podle názvu nic nevrátilo, systematické prohledání nebylo možné).

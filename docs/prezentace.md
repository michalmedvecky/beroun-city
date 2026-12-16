# Prezentace pro radu města

Scénář pro přednášejícího. Patnáct minut, varianta na pět minut, záloha bez sítě. Všechno jde odehrát bez zásahu do kódu.

## Co budeš potřebovat

| Co | Kde |
|---|---|
| plátno nebo televize | otevřená plocha `/displej` přes celou obrazovku (F11) |
| tvůj telefon nebo tablet | ovládání `/displej/ovladani`, chráněné kódem přednášejícího |
| notebook | běží na něm prohlížeč s displejem, v záloze i celý server |
| telefony radních | stačí fotoaparát a prohlížeč, nic se neinstaluje |

Proměnné prostředí, které musí server mít:

| Proměnná | K čemu |
|---|---|
| `DEMO_ACCESS_CODE` | přístupový kód do dema, je v QR kódu na plátně |
| `PRESENTER_CODE` | kód k ovládání prezentace; bez něj ovládání nejde otevřít |
| `DEMO_PUBLIC_URL` | adresa, kterou otevřou telefony v místnosti (např. `http://192.168.0.10:8787`); bez ní QR kód použije adresu, na které běží displej |
| `OPENAI_API_KEY` | nepovinné; bez něj Medvěd a moderátor běží na pravidlech a demo to přizná |

## Den předem

1. `pnpm reset` nebo tlačítko **Resetovat demo** v ovládání. Trvá pár vteřin.
2. Otevři `/displej/kontrola`. Všechny řádky mají být zelené, kromě AI a upozornění do telefonu, pokud je záměrně nemáš. Stránka ukáže i čas od posledního resetu.
3. Na iPhonu a na Androidu otevři QR kód z plátna, vyber si roli a projdi bod 3 scénáře. Upozornění do telefonu chodí na iPhonu jen aplikaci přidané na plochu.
4. Zkontroluj, že máš u sebe zálohu: video průchodu a notebook s nainstalovaným demem (viz [Záloha bez sítě](#záloha-bez-sítě)).

## Hodinu předem

1. Zapoj notebook k plátnu, otevři `/displej`, celá obrazovka.
2. Na svém telefonu otevři `/displej/ovladani`, zadej kód přednášejícího.
3. V ovládání zmáčkni **Resetovat demo** a potvrď. Displej se obnoví sám.
4. Projdi kartu **Kontrola** dole v ovládání (stejná jako `/displej/kontrola`). Zelená u serveru, dat, pověření provozovatele a resetu.
5. Ve scénách nech **Výklad (střídá se sám)**. Displej sám střídá dnešní akce, odjezdy, otázku týdne a upozornění.

## Patnáct minut

Časy jsou orientační. Co říkáš, je v uvozovkách jen jako vodítko, ne k odříkání.

### 0:00 Úvod (1 min)

- **Plátno:** výklad.
- **Ty:** „Tohle je neoficiální demo. Nic z toho není web ani aplikace města. Ukážeme si, jak by mohla vypadat otevřená městská platforma, kterou město vlastní a provozovatel jen pronajímá.“
- **Ovládání:** přepni scénu na **Místnost: QR a živé dění**.

### 1:00 Vstup do místnosti (2 min)

- **Plátno:** velký QR kód, počet lidí uvnitř, prázdný proud živého dění.
- **Radní:** naskenují QR kód. Kód v odkazu je pustí rovnou dovnitř. Vyberou si roli v přepínači nahoře (Teenager, Rodič, Senior, Turista, Podnikatel, Úřednice, Trenér) nebo zůstanou sami za sebe.
- **Plátno:** roste počet lidí uvnitř, v proudu se objeví „Nový člověk ve městě“.
- **Ty:** „Telefon si sám vyrobil klíč. Ten klíč telefon nikdy neopustí. Každý záznam, který teď uděláte, je tím klíčem podepsaný a server podpis ověří. Tohle je v demu skutečné.“

### 3:00 Každý den (3 min)

- **Radní:** na domovské obrazovce aplikace otevřou **Dnes v Berouně**, **Závady** a **Rozhodování**. Kdo chce, nahlásí závadu, hlasuje v otázce týdne, napíše příspěvek do **Dění**.
- **Ovládání:** **Spustit otázku týdne**, ať je o čem hlasovat.
- **Plátno:** závady naskočí na mapu, hlasy jen jako počet, příspěvky s přezdívkou.
- **Ty:** „Na plátně je jen to, co je veřejné. Kdo jak hlasoval, displej neví.“

### 6:00 Lidé kolem a soukromí (2 min)

- **Radní:** v **Sousedé** si mezi sebou vymění kód kámoše, pošlou si zprávu, kdo je v roli Podnikatel, vystaví nabídku.
- **Plátno:** „Dva lidé jsou kámoši“, „Někdo poslal soukromou zprávu“ bez obsahu a bez jmen, nová nabídka.
- **Ty:** „Že zpráva vznikla, server ví. Co v ní je, displej nikdy neukáže. V demu zprávy šifrované nejsou, v ostrém provozu by byly a rentgen to říká.“

### 8:00 Rentgen (1 min)

- **Radní:** na libovolné obrazovce klepnou na tlačítko rentgenu.
- **Ty:** „Každá obrazovka vám řekne, jaký záznam vznikl, kdo ho podepsal, kde by ležel a co je tady v demu skutečné a co naoko. Nic netvrdíme, co neumíme.“
- Kdo chce vidět všechno pohromadě, otevře **Jak to funguje** (`/app/rentgen`).

### 9:00 Krizové upozornění (1 min)

- **Ovládání:** karta **Krizové upozornění**, předvyplněný nadpis „Zkouška: velká voda na Berounce“, **Vydat upozornění na 30 minut**.
- **Plátno:** upozornění přebije všechno.
- **Radní:** upozornění vidí nahoře v aplikaci.
- **Ty:** „Upozornění podepsalo město. Kdyby ho kdokoli podvrhl, telefony ho nezobrazí.“
- **Ovládání:** **Odvolat upozornění**. Plátno se vrátí.

### 10:00 Dvě města (2 min)

- **Ovládání:** scéna **Dvě města**.
- **Radní:** v přepínači 📍 zvolí **Králův Dvůr**. Jsou tam návštěvníky, ne občany.
- **Plátno:** Beroun a Králův Dvůr vedle sebe, vzájemné uznání, návštěvníci, co si města vyměnila a co ne.
- **Ty:** „Každé město má svou instanci a svůj klíč. Vymění si jen potvrzení, že člověka znají. Data o něm zůstávají doma.“
- **Radní:** přepnou se zpátky na Beroun.

### 12:00 Kdo to drží (2 min)

- **Ovládání:** scéna **Kdo to drží**.
- **Plátno:** klíč města a jeho držitelé, pověření provozovatele s datem konce, svědci, kopie.
- **Ovládání:** **Beroun: odebrat pověření** (nebo totéž tlačítko přímo na obrazovce Kdo to drží).
- **Radní:** zkusí cokoli napsat. Aplikace řekne, že zápisy teď nejdou. Čtení běží dál.
- **Ty:** „Město provozovateli pověření dalo a může mu ho vzít. Data zůstávají, nový provozovatel pokračuje nad stejnými daty.“
- **Ovládání:** **Beroun: vydat nové pověření**. Zápisy zase jdou.
- **Ty:** „Podpis pověření a jeho odebrání jsou tady skutečné. Držitelé klíče, svědci a kopie jsou v demu naoko.“

### 14:00 Závěr (1 min)

- **Ovládání:** scéna **Medvěd** nebo zpátky **Výklad (střídá se sám)**.
- **Ty:** „Všechno, co jste teď dělali, zmizí jedním tlačítkem.“
- **Ovládání:** **Resetovat demo**. Telefony se samy vrátí na začátek a ukážou, že demo začalo znovu.

## Pět minut

1. **0:00** Úvod a scéna **Místnost**. Radní naskenují QR kód.
2. **1:00** Otázka týdne spustit, radní hlasují a nahlásí závadu. Na plátně počet hlasů a mapa.
3. **2:30** Krizové upozornění vydat a zrušit.
4. **3:30** Scéna **Kdo to drží**, odebrat a obnovit pověření.
5. **4:30** Rentgen na jedné obrazovce a reset.

## Když něco nejde

| Potíž | Co udělat |
|---|---|
| hlasování trvá dlouho | **Snížit prahy na 3** a **Čas 10×** nebo **Čas 60×** v ovládání |
| displej ukazuje staré věci | v ovládání **Resetovat demo**, displej i telefony se obnoví |
| někdo se nedostane dovnitř | na plátně je QR kód i adresa, kód je v odkazu |
| Medvěd neodpovídá | bez AI klíče odpovídá podle pravidel, rentgen to vysvětlí |
| nejde wifi | záloha bez sítě, níže |

## Záloha bez sítě

### Demo z notebooku na vlastním hotspotu

Celé demo běží v jednom procesu a nepotřebuje internet. Mapa bez internetu ukáže jen body bez podkladu.

1. Den předem na notebooku: `pnpm install`, `pnpm build`, `pnpm seed`. Převzatý obsah musí ležet v `data/` (`pnpm import:data` se spouští ručně a potřebuje internet, proto předem).
2. Zapni na notebooku hotspot. Zjisti adresu notebooku v síti hotspotu (například `192.168.137.1`).
3. Spusť server:

   ```sh
   DEMO_ACCESS_CODE=… PRESENTER_CODE=… DEMO_PUBLIC_URL=http://192.168.137.1:8787 pnpm start
   ```

4. Displej otevři na `http://localhost:8787/displej`, ovládání na `http://localhost:8787/displej/ovladani`.
5. Radní se připojí na hotspot a naskenují QR kód. Odkaz v něm vede na adresu z `DEMO_PUBLIC_URL`.
6. `/displej/kontrola` ukáže, co bez internetu nepojede (AI, upozornění do telefonu).

Pozor: bez HTTPS některé telefony nepovolí upozornění do telefonu a instalaci na plochu. Zbytek dema funguje.

### Video

Nahraný průchod scénářem leží mimo git (dvě videa: plátno a telefon), kde přesně, je v pull requestu balíku 14. Před prezentací si je zkopíruj na notebook. Když nepůjde nic, pusť je vedle sebe a komentuj podle scénáře výše.

Nové video nahraješ takto: spusť demo, otevři displej a vedle něj telefon (nebo okno prohlížeče úzké 360 px) a nahrávej obrazovku nástrojem svého systému, zatímco hraješ scénář. Je to lepší než automatický záznam, protože uslyšíš vlastní komentář.

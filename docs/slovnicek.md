# Slovníček

Dokumentace je česky, názvy v kódu anglicky. Tato tabulka drží jeden pojem pro jednu věc. Kdo přidává nový pojem, přidá ho sem.

| Česky | V kódu | Co to je |
|---|---|---|
| záznam | record | malý neměnný podepsaný objekt, základ všeho |
| otisk | hash | adresa záznamu nebo souboru podle obsahu |
| seznam | checkpoint | pravidelně podepisovaný seznam otisků přijatých záznamů |
| svědek | witness | nezávislá strana, která seznam spolupodepisuje |
| schránka | inbox | místo v úložišti, kam klient zapisuje nové záznamy |
| příjem | ingest | úloha, která záznamy ze schránky ověří a zařadí |
| úklid | sweeper | úloha, která maže po expiraci |
| expirace | expiry | okamžik, od kterého se záznam nezobrazuje |
| štítek | label | veřejné označení záznamu moderátorem |
| stažení | takedown | odstranění nelegálního obsahu podepsané rolí města |
| recept | recipe | veřejný předpis, jak se skládá feed |
| identita | identity | trvalé číslo účtu |
| klíč zařízení | device key | klíč, kterým zařízení podepisuje záznamy |
| potvrzení | credential | podepsané tvrzení o identitě, například stupeň ověření |
| stupeň | tier | anonymní, návštěvník, bydlí v Berouně, občan |
| anonymní | anonymous | identita jen z klíče zařízení |
| návštěvník | visitor | ověřený, bez bydliště ve městě |
| bydlící | resident | bydlí ve městě bez trvalého pobytu |
| občan | citizen | trvalý pobyt ve městě |
| kámoš | friend | vazba potvrzená naživo přes QR |
| instituce | institution | identita se seznamem členů a rolí |
| úřední zařízení | institution device | stálý člen konverzací instituce, drží historii |
| případ | case | soukromá konverzace s institucí se stavem |
| veřejný dotaz | public question | otázka na instituci s veřejnou odpovědí |
| klíč města | root key | kořenový klíč instance |
| držitel | keyholder | člověk s částí klíče města |
| pověření | delegation | časově omezené právo provozovatele |
| provozovatel | operator | kdo z pověření města službu řídí |
| instance | instance | jedno město s vlastním klíčem a konfigurací |
| uznání | recognition | podpis, kterým jedno město uznává instanci druhého |
| svazek | alliance | společný seznam instancí, který členové spolupodepisují |
| federace | federation | spolupráce instancí bez centra |
| rozcestník | manifest | podepsaný soubor, kde klient najde úložiště a aktuální seznam |
| studená kopie | cold copy | záloha města, kde provozovatel nemůže mazat |
| nabídka | offer | půjčím, daruju, prodám, parkování, nabíjení, spolujízda |
| poptávka | request | nabídka obráceně |
| výměna | exchange | dokončená domluva mezi dvěma lidmi |
| povolenka | permit | podepsané právo použít zařízení v daném čase |
| lístek | ballot token | anonymní oprávnění k jednomu hlasu |
| vydavatel | issuer | kdo razítkuje lístky |
| vyhlášení | poll | záznam, kterým instituce hlasování zahajuje |
| návrh občanů | proposal | návrh s veřejnými podpisy |
| odznak | badge | potvrzení o splněné výzvě |
| výzva | challenge | úkol ve skutečném světě |
| příběh | story | příspěvek na celou obrazovku, mizí za 24 hodin |
| konektor | connector | agent, který přináší data z jiného zdroje |
| rentgen | x-ray | režim dema, který ukazuje, co se děje pod kapotou |
| plocha | surface | jedna ze čtyř částí klienta: web, aplikace, průvodce, displej |
| vzhled | theme | klasický (`classic`) nebo obrázkový (`visual`), přepíná se atributem `data-theme` |
| kresba náměstí | townscape | linka Husova náměstí s Plzeňskou bránou obkreslená z fotky, nahoře na webu a v přehledu dne; ve dne akvarel, od podvečera rozsvícená okna (`mood`), obrázkový vzhled je podvečer |
| nálada | mood | denní doba kresby náměstí: ráno, den, podvečer, noc |
| ikona | icon | čárová kresba z `packages/ui` místo emoji; `Glyph` převede staré emoji na ikonu |
| funkce | feature | jedna služba v aplikaci, zapsaná v registru funkcí |
| registr funkcí | feature registry | jediný seznam funkcí, z něj vzniká navigace a rozcestí |
| rozcestí | app home | úvodní obrazovka aplikace se všemi funkcemi |
| přístupový kód | access code | kód pro vstup do uzavřeného dema |
| role | role | připravená postava v demu, například senior nebo úřednice |
| spodní list | bottom sheet | panel, který vyjede zespodu obrazovky |
| oznámení (v rozhraní) | toast | krátká zpráva, která sama zmizí |
| štítek (v rozhraní) | tag | malé označení v rozhraní; neplést se štítkem moderátora (label) |
| obálka záznamu | envelope | pole, která nese každý záznam: typ, instance, autor, klíč, čas, expirace, viditelnost, podpis |
| tělo záznamu | body | obsah záznamu podle schématu jeho typu |
| typ záznamu | record type | druh záznamu pojmenovaný obrácenou doménou, například `city.beroun.feed.post` |
| kanonická podoba | canonical form | přesné bajty záznamu, které se podepisují a z nichž je otisk |
| lexikon | lexicon | schéma ve formátu AT Protocolu, do kterého jdou naše typy převést |
| viditelnost | visibility | veřejné (`public`), šifrované (`encrypted`), neveřejné (`private`) |
| okruh čtenářů | audience | kdo smí číst neveřejný záznam kromě autora |
| agent | agent | program s vlastním klíčem, který smí psát jen své typy: moderátor, konektor, Medvěd, vydavatel lístků |
| podepsaný kód | signed code | krátký podepsaný obsah pro QR kód nebo přihlášení, s platností |
| přihlášení ke čtení | session code | krátce platný podepsaný kód, kterým se identita prokáže při čtení neveřejných záznamů |
| smazání autorem | retraction | záznam, kterým autor vyvolá expiraci svého záznamu hned |
| odvolání | appeal | žádost autora, aby štítek posoudil člověk |
| náhrobek | tombstone | co server vrátí místo záznamu, který expiroval, byl smazán nebo stažen |
| živé změny | live stream | proud nových záznamů přes Server-Sent Events |
| soubor | file / media | fotka nebo video uložené pod svým otiskem |
| úložiště souborů | blob store | disk nebo S3, kam jdou fotky a videa |
| kontrola při příjmu | ingest hook | dodatečná kontrola typu, kterou přidává balík funkce |
| registr serverových funkcí | server feature registry | jediný seznam serverových částí funkcí |
| členství | membership | člen instituce a jeho role |
| správce | admin | role v instituci, která jmenuje členy |
| akce | event | událost v kalendáři |
| účast | attendance | „jdu taky“ nebo docházka |
| spolek | club | instituce spolku a jeho veřejná stránka |
| hlášení závady | defect | závada ve městě s místem |
| stav závady | defect status | nahlášeno, převzato, vyřešeno |
| krizové upozornění | alert | upozornění města s úrovní a koncem platnosti |
| místo | place | bod na mapě |
| převzatý obsah | imported content | položka z webu města nebo otevřených dat se zdrojem |
| rezervace | reservation | žádost o termín u nabídky |
| obálka zprávy | message envelope | jedna soukromá zpráva v konverzaci |
| odpověď | answer | veřejná odpověď instituce |
| vydání lístku | ballot issuance | záznam, že si identita vyzvedla lístek |
| hlas | vote | odevzdaný hlas bez vazby na člověka |
| podpis návrhu | proposal signature | veřejná podpora návrhu občanů |
| závazek | commitment | „co s tím uděláme“ k hlasování nebo návrhu |
| ukázkový záznam | note | záznam ukázkové funkce, vzor pro ostatní balíky |
| smyšlený obyvatel | fictional resident | člověk z dema, který neexistuje; jeho jméno je zjevně vymyšlené a nese značku „(smyšlená postava)“ |
| výchozí stav | seed state | demo po `pnpm seed` nebo `pnpm reset`: smyšlený svět, zástupky a převzatý obsah |
| zástupka převzatého obsahu | import placeholder | smyšlená položka na místě obsahu webu města, který se ještě nepřevzal; je výslovně označená |
| import | import | jednorázové převzetí obsahu webu města a otevřených dat do `data/` |
| ověření | verification | cesta, kterou identita získá vyšší stupeň: banka, státní identita, úřad nebo rodič (v demu naoko) |
| postava | persona | role z přepínače, která je skutečná identita s vlastním klíčem a stupněm |
| podepsaný kód | signed code | krátce platný kód v QR, podepsaný klíčem zařízení: kámoš, přepážka, nové zařízení, obnova |
| rodič | guardian | člověk, který potvrdil dětský účet a nastavuje, co dítě smí |
| revokace | revocation | záznam „klíč neplatí od okamžiku T“, v aplikaci zamknutí klíče |
| obnova | recovery | připojení nového klíče k identitě po ztrátě mobilu |
| zánik anonymní identity | anonymous expiry | zamčení klíčů anonymní identity, kterou nikdo dlouho nepoužil |
| přihláška | enrollment | žádost o členství („chci se přidat“) nebo přihláška dítěte do oddílu, kroužku či tábora; stav dává spolek a žadatel |
| měnící se kód | rotating code | podepsaný kód odznaku, který se na obrazovce pořadatele obnovuje a platí jen půl minuty |
| Berounské hodiny | Beroun hours | dobrovolná práce za kredit: nabídka práce, potvrzení hodin pořadatelem, výměna za odměnu od města |
| nabídka práce | volunteer shift | co, kdy a kolik hodin chce instituce nebo spolek od dobrovolníků |
| potvrzení hodin | hours confirmation | záznam pořadatele, kterým teprve vznikne kredit |
| kredit | credit | potvrzené hodiny minus hodiny vyměněné za odměny |
| ranní přehled | morning overview | úvodní obrazovka aplikace „Dnes v Berouně“: svoz, uzavírky, doprava, akce dne, otázka týdne |
| moje ulice | my street | ulice, podle které se skládá přehled; uložená jen v zařízení |
| krizové upozornění | alert | záznam města o informaci, pozoru nebo nebezpečí s koncem platnosti; ukáže se nahoře nad vším |
| závada | defect | hlášení problému ve městě s přesným místem závady, fotkou a stavem nahlášeno, převzato, vyřešeno |
| taky mi to vadí | me too | reakce, kterou se člověk přidá k nahlášené závadě |
| parkovací lístek | parking ticket | neveřejný záznam o zaplaceném parkování se zónou, SPZ a časem; po vypršení sám skončí |
| poplatek | fee payment | zaplacený místní poplatek za psa nebo odpad (v demu naoko) |
| průkazka | wallet card | karta v peněžence s kódem k ukázání, třeba knihovna nebo vstup |
| zaslepený podpis | blind signature | razítko vydavatele na lístku, který při razítkování neviděl; z lístku pak nepozná, komu ho dal |
| potvrzenka | receipt | otisk vlastního hlasu, podle kterého ho člověk najde ve veřejném seznamu hlasů |
| seznam hlasů | vote list | veřejný seznam všech hlasů bez jmen; kdokoli si z něj výsledek přepočítá |
| práh | threshold | počet hlasů, od kterého se zveřejní výsledek, nebo podpisů, od kterého musí radnice odpovědět |
| závazek | commitment | záznam „co s tím uděláme“, kterým instituce odpoví na hlasování nebo návrh |
| dluh | debt | po termínu chybí závazek; svítí veřejně u instituce |
| otázka týdne | weekly question | jedno malé hlasování týdně, výsledek hned od prahu |
| feed | feed | seznam příspěvků a příběhů, který se skládá v telefonu podle receptu a má konec |
| zdroj (receptu) | source | skupina autorů, od které chceš příspěvky: radnice, městské organizace, spolky, podniky, kámoši, kámoši kámošů, převzaté, turisti |
| proč to vidím | why you see this | věta u příspěvku, která říká, podle kterého zdroje receptu se ve feedu objevil |
| označený příspěvek | labelled post | příspěvek se štítkem moderátora: schovaný za upozornění s důvodem, ne smazaný |
| převzetí z jiné sítě | import from another network | příspěvek se značkou #brana z propojeného účtu, vždy s uvedením původu; v demu naoko |
| virtuální nabíječka | virtual charger | obrazovka, která v demu hraje sdílenou nabíječku: ověří povolenku a „pustí proud“ |
| průběh nabíjení | usage | záznam o začátku, konci (spotřeba, částka) a zaplacení nabíjení |
| QR platba | QR payment | český kód pro platbu (SPD) na účet majitele, platforma na peníze nesahá |
| odběr | subscription | „dej vědět, když někdo poblíž nabídne…“, vyhodnocuje telefon |
| hrubá poloha | coarse area | veřejný čtverec asi 300 × 300 m u nabídky |
| konverzace | conversation | soukromá domluva dvou lidí nebo skupiny; zprávy mají společné číslo konverzace |
| karta ve zprávě | message card | nabídka, QR platba nebo přesné místo vložené do konverzace |
| dotaz na radnici | public question | veřejný dotaz na instituci s veřejnou odpovědí (výchozí cesta k úřadu) |
| případ | case | soukromá konverzace občana s institucí se stavem otevřeno a uzavřeno |
| pracoviště úředníka | clerk workplace | obrazovka člena instituce: fronta dotazů a případů, odpověď, předání, uzavření |
| výměna úředníka | clerk swap | správce odebere člena instituce a přidá nového; odebraný nové zprávy nevidí |
| Medvěd | assistant | asistent, který odpovídá textem i hlasem jen z veřejného obsahu a vždy s odkazem na zdroj |
| připravená odpověď | stored answer | předem napsaná odpověď Medvěda na častou otázku; použije se bez klíče, po stropu útraty nebo při výpadku API |
| předání na radnici | handoff | když Medvěd neví, nabídne předvyplněný veřejný dotaz na radnici |
| strop útraty | daily budget | kolik smí demo za den utratit za AI; po něm se API nevolá |
| fronta moderátora | moderation queue | příspěvky, které čekají na posouzení moderátorem, třeba když API nejde |
| pravidla platformy | platform rules | veřejný seznam toho, co a proč moderátor označí |
| server MCP | MCP server | rozhraní, přes které jiní AI asistenti čtou veřejná data dema; nic nezapisuje |
| skupina návštěvníků | visitor group | druh turisty v průvodci (rodiny, pěší, cyklisté, vodáci, senioři, historie, vlakem z Prahy), podle něj se skládá úvod, tipy a mapa |
| hotový výlet | ready-made trip | pořadí zastávek v průvodci s délkou, náročností a dopravou, půldenní nebo celodenní |
| ilustrace místa | place illustration | kreslený obrázek místa bez volné fotky, z balíku ui |
| web města | city web | plocha `/`: nová tvář webu města nad převzatým obsahem a živými záznamy |
| životní situace | life situation | krátký návod „co potřebuju vyřídit“ s odkazem na původní stránku |
| okamžité hledání | instant search | hledání v prohlížeči, které odpovídá při psaní a snese překlepy a chybějící diakritiku |
| displej | display | plocha na plátno a do výkladu, jen čte veřejné záznamy |
| scéna | scene | co displej právě ukazuje (výklad, místnost, dvě města, kdo to drží, Medvěd) |
| výklad | showcase | scéna displeje, která se sama střídá: akce, odjezdy, otázka týdne, upozornění |
| živé dění | display event | událost z místnosti na displeji, složená jen z veřejných částí záznamů |
| přednášející | presenter | kdo vede prezentaci; ovládá displej a demo vlastním kódem |
| ovládání prezentace | presenter controls | skrytá stránka přednášejícího `/displej/ovladani` |
| kontrola před prezentací | preflight | stránka se stavem všeho, na čem demo stojí |
| počítadlo resetů | reset epoch | číslo, které reset zvýší; telefony podle něj poznají reset a vrátí se na začátek |
| zabydlení postavy | persona settling | postava z přepínače dostane kámoše a uvítání od svého dvojníka ze smyšleného světa |
| přehled rentgenu | x-ray overview | všechny popisy rentgenu pohromadě (`/app/rentgen`) |
| zálohový archiv | backup archive | jeden soubor `.tar.gz` s databází, soubory a klíči dema, vzniká příkazem `pnpm backup` |
| kontrola uzavřenosti | closedness check | skript, který zvenku ověří, že bez přístupového kódu nic kromě vstupní stránky není dostupné |
| zátěžová zkouška | load test | skript, který napodobí třicet telefonů v místnosti a změří odezvu |
| stav pro přednášejícího | presenter status | `/api/ops/status`: zdraví, chyby a denní útrata za AI |

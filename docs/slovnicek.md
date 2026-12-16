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
| funkce | feature | jedna služba v aplikaci, zapsaná v registru funkcí |
| registr funkcí | feature registry | jediný seznam funkcí, z něj vzniká navigace a rozcestí |
| rozcestí | app home | úvodní obrazovka aplikace se všemi funkcemi |
| přístupový kód | access code | kód pro vstup do uzavřeného dema |
| role | role | připravená postava v demu, například senior nebo úřednice |
| spodní list | bottom sheet | panel, který vyjede zespodu obrazovky |
| oznámení (v rozhraní) | toast | krátká zpráva, která sama zmizí |
| štítek (v rozhraní) | tag | malé označení v rozhraní; neplést se štítkem moderátora (label) |

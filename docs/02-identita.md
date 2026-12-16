# Identita

Stav: domluveno, pokud není uvedeno jinak.

## Základ

- **Identita je trvalá, klíče se střídají.** Identita je číslo účtu. Klíče zařízení se k ní připojují a odpojují. Revokuje se klíč, ne identita, takže člověku po ztrátě mobilu zůstanou kámoši, odznaky i historie.
- **Klíč vzniká v zařízení a neopouští ho.** Backend zná jen veřejné části klíčů.
- **Každý záznam je podepsaný klíčem zařízení.**
- **Druhé zařízení** má vlastní klíč, který podepíše to první.

## Stupně

| Stupeň | Jak vznikne | Co smí |
|---|---|---|
| **Anonymní** | sama při prvním otevření, jen z klíče zařízení, bez registrace | číst, ukládat si nastavení, sbírat odznaky |
| **Návštěvník** | ověření bankou, bez bydliště v Berouně | navíc reagovat na parkování a nabíjení, psát |
| **Bydlí v Berouně** | bez trvalého pobytu, potvrzuje úřad | jako občan, kromě hlasování vyhrazených občanům |
| **Občan** | trvalý pobyt v Berouně, ověřuje město přes banku nebo státní identitu | všechno |

- Anonymní identita zaniká po 30 dnech bez použití. Lhůta je nastavitelná.
- Vyplnění údajů i ověření je dobrovolné.
- Kdo smí v kterém hlasování hlasovat, určuje jeho vyhlášení.
- Přesné rozdělení práv mezi stupni „bydlí v Berouně“ a „občan“ je zatím návrh.

Proč anonymní identita nepíše veřejně: byla by to brána pro spam.

Ověřený občan jiného města, které moje město uznává, je u mě rovnou návštěvník, viz [Federace](11-federace.md).

## Co je vidět

- Veřejně jen **přezdívka a stupeň ověření**. Skutečné jméno si může zapnout každý sám.
- Instituce a podniky vystupují vždy pod skutečným názvem.

## Co ověření ukládá

- Ověřovací služba vydá podepsané potvrzení jen s tím, co je potřeba: stupeň a věková skupina.
- Jméno ani datum narození se neukládají.
- Neveřejně a zašifrované klíčem města zůstávají dvě věci: **nevratný otisk** identifikátoru, aby jeden člověk neměl deset účtů, a **rok narození** kvůli věkově omezeným hlasováním. Telefon z něj prokazuje jen příslušnost ke skupině, například 13 až 18 let.

## Děti

- Účet dítěte potvrzuje rodič svou ověřenou identitou. Tím vzniká vazba pro dohled.
- Rodič podepisuje recept feedu, tedy co dítě uvidí.
- Příspěvky dětí jsou šifrované pro kámoše a rodiče.
- Děti do 15 let si nabídky prohlížejí, reagovat můžou jen se schválením rodiče.

## Kámoši

- Přidávají se jen naživo: jeden ukáže kód, druhý ho naskenuje.
- Kód je podepsaný klíčem platformy a platí krátce. Podvržený kód aplikace nepřijme.

## Instituce

- Odbor úřadu, škola, spolek nebo podnik je identita se skutečným názvem a podepsaným seznamem členů s rolemi: správce, člen, jen čtení.
- Správce městských institucí jmenuje město svým klíčem.
- Podrobnosti ve scénáři 4 v [Scénáře](07-scenare.md).

## Ztráta mobilu

1. Zamknout jde okamžitě odkudkoli, z jiného zařízení nebo přes kámoše.
2. Nový telefon vygeneruje nový klíč a někdo ho k identitě připodepíše: banka, úřad, rodič, nebo tři ověření kámoši.
3. Obnova přes kámoše má 48 hodin čekání, během kterých ji původní zařízení může zastavit.
4. Starý klíč dostane záznam „neplatí od okamžiku T“. Starší záznamy zůstávají platné.
5. Soukromé konverzace se ztrátou zmizí. Zálohy přijdou později, návrh pro ně nechává místo.

## Co víme z průzkumu

- Státní Identitu občana smí napojit jen obec jako orgán veřejné moci. Ověřovat tedy musí město, ne soukromý provozovatel.
- Bank iD adresu poskytuje, podmínky ale zřejmě nedovolují ověřovat pro jiné provozovatele.
- „Bydlí bez trvalého pobytu“ nejde strojově doložit žádným kanálem, proto úřad.
- Evropská digitální peněženka bude v Česku podle státu až koncem roku 2027.
- Klíč v prohlížeči na iPhonu je křehký: Safari maže data stránky po sedmi dnech bez použití, pokud si ji člověk nepřidá na plochu. Obnova identity proto musí fungovat hladce.
- Passkeys neumějí podepsat libovolná data. Pro podpis záznamů se použije klíč ve WebCrypto.

Podrobnosti a zdroje: [průzkum identity a klíčů](pruzkum/technologie-identita-a-klice.md).

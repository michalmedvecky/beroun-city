# Přehled typů záznamů

Vygenerováno z definic v `src/types/` příkazem `pnpm --filter @beroun/records overview`. Ručně neupravuj.

Každý záznam má obálku (typ, instance, autor, klíč zařízení, čas, expirace, viditelnost, podpis), viz [README](README.md). Tady je jen tělo (`body`).

| Klíč v kódu | Typ | Česky | Kdo smí psát |
|---|---|---|---|
| `identity` | `city.beroun.actor.identity` | identita | člověk (i anonymní) |
| `deviceKey` | `city.beroun.actor.deviceKey` | klíč zařízení | člověk (i anonymní); instance klíčem města |
| `keyRevocation` | `city.beroun.actor.keyRevocation` | revokace klíče | člověk (i anonymní); instance klíčem města |
| `credential` | `city.beroun.actor.credential` | potvrzení | instance klíčem města |
| `friendship` | `city.beroun.actor.friendship` | kámošství | člověk od stupně „návštěvník“ |
| `guardianSettings` | `city.beroun.actor.guardianSettings` | nastavení dohledu | člověk od stupně „návštěvník“ |
| `institution` | `city.beroun.org.institution` | instituce | instance klíčem města |
| `membership` | `city.beroun.org.membership` | členství | instance klíčem města; za instituci její správce |
| `delegation` | `city.beroun.trust.delegation` | pověření | instance klíčem města |
| `recognition` | `city.beroun.trust.recognition` | uznání instance | instance klíčem města |
| `checkpoint` | `city.beroun.trust.checkpoint` | seznam | instance klíčem města |
| `post` | `city.beroun.feed.post` | příspěvek | člověk od stupně „návštěvník“; za instituci její člen; agent konektor |
| `story` | `city.beroun.feed.story` | příběh | člověk od stupně „návštěvník“; za instituci její člen |
| `reaction` | `city.beroun.feed.reaction` | reakce | člověk od stupně „návštěvník“; za instituci její člen |
| `recipe` | `city.beroun.feed.recipe` | recept | člověk (i anonymní) |
| `label` | `city.beroun.moderation.label` | štítek | agent moderátor; za instituci její člen |
| `appeal` | `city.beroun.moderation.appeal` | odvolání | člověk od stupně „návštěvník“; za instituci její člen |
| `takedown` | `city.beroun.moderation.takedown` | stažení | instance klíčem města; za instituci její správce |
| `retraction` | `city.beroun.record.retraction` | smazání autorem | člověk (i anonymní); za instituci její člen; instance klíčem města; agent konektor; agent moderátor |
| `offer` | `city.beroun.market.offer` | nabídka | člověk od stupně „návštěvník“; za instituci její člen |
| `exchange` | `city.beroun.market.exchange` | výměna | člověk od stupně „návštěvník“; za instituci její člen |
| `permit` | `city.beroun.market.permit` | povolenka | člověk od stupně „návštěvník“; za instituci její člen |
| `reservation` | `city.beroun.market.reservation` | rezervace | člověk od stupně „návštěvník“ |
| `messageEnvelope` | `city.beroun.message.envelope` | obálka zprávy | člověk od stupně „návštěvník“; za instituci její člen; agent Medvěd (asistent) |
| `case` | `city.beroun.office.case` | případ | člověk od stupně „návštěvník“; za instituci její člen |
| `question` | `city.beroun.office.question` | veřejný dotaz | člověk od stupně „návštěvník“ |
| `answer` | `city.beroun.office.answer` | odpověď | za instituci její člen |
| `poll` | `city.beroun.vote.poll` | vyhlášení hlasování | za instituci její člen; instance klíčem města |
| `ballotIssuance` | `city.beroun.vote.ballotIssuance` | vydání lístku | agent vydavatel hlasovacích lístků |
| `vote` | `city.beroun.vote.vote` | hlas | jednorázový klíč bez identity |
| `proposal` | `city.beroun.vote.proposal` | návrh občanů | člověk od stupně „návštěvník“ |
| `proposalSignature` | `city.beroun.vote.proposalSignature` | podpis návrhu | člověk od stupně „návštěvník“ |
| `commitment` | `city.beroun.vote.commitment` | závazek „co s tím uděláme“ | za instituci její člen |
| `event` | `city.beroun.community.event` | akce | člověk od stupně „návštěvník“; za instituci její člen; agent konektor |
| `attendance` | `city.beroun.community.attendance` | účast | člověk od stupně „návštěvník“; za instituci její člen |
| `club` | `city.beroun.community.club` | spolek | za instituci její člen |
| `enrollment` | `city.beroun.community.enrollment` | přihláška | člověk od stupně „návštěvník“; za instituci její člen |
| `volunteerShift` | `city.beroun.community.volunteerShift` | nabídka dobrovolnické práce | za instituci její člen |
| `hoursConfirmation` | `city.beroun.community.hoursConfirmation` | potvrzení hodin | za instituci její člen |
| `rewardRedemption` | `city.beroun.community.rewardRedemption` | výměna kreditu | člověk od stupně „návštěvník“ |
| `challenge` | `city.beroun.community.challenge` | výzva | za instituci její člen; instance klíčem města |
| `badge` | `city.beroun.community.badge` | odznak | člověk (i anonymní) |
| `defect` | `city.beroun.city.defect` | hlášení závady | člověk od stupně „návštěvník“ |
| `defectStatus` | `city.beroun.city.defectStatus` | stav závady | za instituci její člen |
| `alert` | `city.beroun.city.alert` | krizové upozornění | instance klíčem města; za instituci její člen |
| `place` | `city.beroun.geo.place` | místo | agent konektor; instance klíčem města; za instituci její člen |
| `imported` | `city.beroun.content.imported` | převzatý obsah | agent konektor |
| `note` | `city.beroun.demo.note` | ukázkový záznam | člověk (i anonymní) |
| `parkingTicket` | `city.beroun.wallet.parkingTicket` | parkovací lístek | člověk od stupně „návštěvník“ |
| `feePayment` | `city.beroun.wallet.feePayment` | zaplacený poplatek | člověk od stupně „bydlí v Berouně“ |
| `walletCard` | `city.beroun.wallet.card` | průkazka | člověk od stupně „bydlí v Berouně“ |
| `usage` | `city.beroun.market.usage` | průběh nabíjení | člověk od stupně „návštěvník“; za instituci její člen |
| `marketReport` | `city.beroun.market.report` | nahlášení nabídky | člověk od stupně „návštěvník“ |

## identita · `city.beroun.actor.identity`

Založení identity a její veřejný profil. První záznam podepíše první klíč zařízení a z něj vznikne číslo identity. Další záznamy tohoto typu profil mění, platí poslední.

- **Klíč v kódu:** `RecordTypes.identity`
- **Kdo smí psát:** člověk (i anonymní)
- **Viditelnost:** veřejné (`public`)
- **Expirace:** neexpiruje
- **Limit:** 30 za 1 den na autora
- **Hlavně pro balíky:** 03

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `nickname` | text | ano | nejvýš 40 znaků |
| `realName` | text | ne | nejvýš 100 znaků |
| `showRealName` | ano/ne | ne |  |

Příklad těla:

```json
{
  "nickname": "Liška z Plzeňky"
}
```

## klíč zařízení · `city.beroun.actor.deviceKey`

Připojí další klíč zařízení k identitě. Podepíše ho platný klíč téže identity (druhé zařízení), nebo instance při obnově (banka, úřad, rodič).

- **Klíč v kódu:** `RecordTypes.deviceKey`
- **Kdo smí psát:** člověk (i anonymní); instance klíčem města
- **Viditelnost:** veřejné (`public`)
- **Expirace:** neexpiruje
- **Dotaz podle `subject`:** pole `identity`
- **Hlavně pro balíky:** 03

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `identity` | text (did) | ano | identita, ke které se klíč připojuje |
| `key` | text (did) | ano | nový klíč ve tvaru did:key |
| `label` | text | ne | nejvýš 60 znaků |

Příklad těla:

```json
{
  "identity": "did:demo:7c1e0f4b9a2d4e6f8a0b1c2d3e4f5a6b",
  "key": "did:key:z6MkrNvTiG39ZteHVjVdqNAGmzdxvCWHudMbbvYqLLz5izrz",
  "label": "tablet"
}
```

## revokace klíče · `city.beroun.actor.keyRevocation`

Klíč přestává platit od chvíle, kdy server revokaci přijal. Starší záznamy podepsané tím klíčem platí dál, nové server odmítne.

- **Klíč v kódu:** `RecordTypes.keyRevocation`
- **Kdo smí psát:** člověk (i anonymní); instance klíčem města
- **Viditelnost:** veřejné (`public`)
- **Expirace:** neexpiruje
- **Dotaz podle `subject`:** pole `identity`
- **Hlavně pro balíky:** 03

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `identity` | text (did) | ano |  |
| `key` | text (did) | ano |  |
| `reason` | text | ne | známé hodnoty: lost, stolen, replaced, other |

Příklad těla:

```json
{
  "identity": "did:demo:7c1e0f4b9a2d4e6f8a0b1c2d3e4f5a6b",
  "key": "did:key:z6MkrNvTiG39ZteHVjVdqNAGmzdxvCWHudMbbvYqLLz5izrz",
  "reason": "lost"
}
```

## potvrzení · `city.beroun.actor.credential`

Podepsané tvrzení ověřovací služby instance o stupni identity, případně věkové skupině a rodiči. Jen to, co je potřeba, žádné jméno ani datum narození. Platí poslední potvrzení instance pro danou identitu.

- **Klíč v kódu:** `RecordTypes.credential`
- **Kdo smí psát:** instance klíčem města
- **Viditelnost:** veřejné (`public`), neveřejné (`private`)
- **Expirace:** neexpiruje
- **Dotaz podle `subject`:** pole `subject`
- **Hlavně pro balíky:** 03, 09

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `subject` | text (did) | ano | ověřená identita |
| `tier` | `anonymous` \| `visitor` \| `resident` \| `citizen` | ano |  |
| `ageGroup` | text | ne | známé hodnoty: under13, 13to15, 15to18, adult |
| `guardian` | text (did) | ne | rodič u dětského účtu |
| `method` | text | ne | známé hodnoty: bank, stateId, office, parent, federation |
| `validUntil` | text (datetime) | ne |  |

Příklad těla:

```json
{
  "subject": "did:demo:7c1e0f4b9a2d4e6f8a0b1c2d3e4f5a6b",
  "tier": "citizen",
  "ageGroup": "adult",
  "method": "bank"
}
```

## kámošství · `city.beroun.actor.friendship`

Vazba potvrzená naživo: autor naskenoval podepsaný kód kámoše. Kód je v záznamu jako důkaz. Kámošství vzniká, když ho zapíšou oba.

- **Klíč v kódu:** `RecordTypes.friendship`
- **Kdo smí psát:** člověk od stupně „návštěvník“
- **Viditelnost:** veřejné (`public`)
- **Expirace:** neexpiruje
- **Dotaz podle `subject`:** pole `friend`
- **Hlavně pro balíky:** 03

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `friend` | text (did) | ano |  |
| `code` | text | ano |  |

Příklad těla:

```json
{
  "friend": "did:demo:2b9d8c7e6f5a4b3c2d1e0f9a8b7c6d5e",
  "code": "eyJraW5kIjoiZnJpZW5kIn0.c2lnbmF0dXJl.did:key:z6Mkef5NMsdout7Ghx81E33anCd2oKmF1VxSht47S1Sd3FPJ"
}
```

## nastavení dohledu · `city.beroun.actor.guardianSettings`

Rodič nastavuje, co dítě smí: jestli musí schvalovat kámoše, jestli smí reagovat na nabídky, a které kámoše už schválil. Podepisuje ho rodič z potvrzení dítěte (guardian), platí poslední záznam pro dítě. Vidí ho jen rodič a dítě.

- **Klíč v kódu:** `RecordTypes.guardianSettings`
- **Kdo smí psát:** člověk od stupně „návštěvník“
- **Viditelnost:** neveřejné (`private`)
- **Expirace:** neexpiruje
- **Limit:** 200 za 1 den na autora
- **Dotaz podle `subject`:** pole `child`
- **Hlavně pro balíky:** 03, 05, 06

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `child` | text (did) | ano | dítě, pro které rodič nastavuje |
| `approveFriends` | ano/ne | ano | dítě smí přidat kámoše jen se schválením |
| `allowOfferReactions` | ano/ne | ano | dítě smí reagovat na nabídky |
| `approvedFriends` | pole: text (did) | ano |  |
| `hideLabeled` | ano/ne | ne | příspěvky s moderátorským štítkem se dítěti skryjí úplně (výchozí), jinak jen za upozornění |

Příklad těla:

```json
{
  "child": "did:demo:2b9d8c7e6f5a4b3c2d1e0f9a8b7c6d5e",
  "approveFriends": true,
  "allowOfferReactions": false,
  "approvedFriends": [
    "did:demo:7c1e0f4b9a2d4e6f8a0b1c2d3e4f5a6b"
  ]
}
```

## instituce · `city.beroun.org.institution`

Založení instituce (odbor, škola, spolek, podnik) se skutečným názvem. Zakládá ji instance svým klíčem. Číslo instituce se odvodí z otisku tohoto záznamu.

- **Klíč v kódu:** `RecordTypes.institution`
- **Kdo smí psát:** instance klíčem města
- **Viditelnost:** veřejné (`public`)
- **Expirace:** neexpiruje
- **Hlavně pro balíky:** 03, 07, 10

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `name` | text | ano | nejvýš 200 znaků |
| `kind` | text | ano | známé hodnoty: office, department, school, library, museum, club, business, other |
| `description` | text | ne | nejvýš 2000 znaků |
| `parent` | text (did) | ne | nadřazená instituce, například úřad u odboru |
| `url` | text (uri) | ne |  |

Příklad těla:

```json
{
  "name": "Odbor dopravy",
  "kind": "department",
  "description": "Silnice, parkování, MHD."
}
```

## členství · `city.beroun.org.membership`

Člen instituce a jeho role: správce, člen, jen čtení. Role „removed“ členství ukončí. Platí poslední záznam pro dvojici instituce a člen. Píše instance nebo správce instituce.

- **Klíč v kódu:** `RecordTypes.membership`
- **Kdo smí psát:** instance klíčem města; za instituci její správce
- **Viditelnost:** veřejné (`public`)
- **Expirace:** neexpiruje
- **Dotaz podle `subject`:** pole `member`
- **Hlavně pro balíky:** 03, 07, 10

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `institution` | text (did) | ano |  |
| `member` | text (did) | ano |  |
| `role` | `admin` \| `member` \| `readonly` \| `removed` | ano |  |
| `title` | text | ne | nejvýš 100 znaků |

Příklad těla:

```json
{
  "institution": "did:demo:org:5e4d3c2b1a0f9e8d7c6b5a4f3e2d1c0b",
  "member": "did:demo:7c1e0f4b9a2d4e6f8a0b1c2d3e4f5a6b",
  "role": "member",
  "title": "referentka"
}
```

## pověření · `city.beroun.trust.delegation`

Instance pověřuje agenta (moderátor, konektor, asistent, vydavatel lístků) nebo provozovatele jeho klíčem na omezenou dobu. Server vydá pověření při startu pro každý klíč agenta. Bez platného pověření provozovatele instance nepřijímá zápisy (balík 14); odvolání je smazání pověření autorem (retraction).

- **Klíč v kódu:** `RecordTypes.delegation`
- **Kdo smí psát:** instance klíčem města
- **Viditelnost:** veřejné (`public`)
- **Expirace:** neexpiruje
- **Dotaz podle `subject`:** pole `agent`
- **Hlavně pro balíky:** 12, 14

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `agent` | text (did) | ano |  |
| `role` | `moderator` \| `connector` \| `assistant` \| `issuer` \| `operator` | ano |  |
| `key` | text (did) | ano |  |
| `validUntil` | text (datetime) | ano |  |

Příklad těla:

```json
{
  "agent": "did:demo:agent:moderator",
  "role": "moderator",
  "key": "did:key:z6MkrNvTiG39ZteHVjVdqNAGmzdxvCWHudMbbvYqLLz5izrz",
  "validUntil": "2027-03-01T00:00:00.000Z"
}
```

## uznání instance · `city.beroun.trust.recognition`

Instance uznává jinou instanci ve vyjmenovaném rozsahu. Ověřený člověk z uznané instance je tu návštěvníkem.

- **Klíč v kódu:** `RecordTypes.recognition`
- **Kdo smí psát:** instance klíčem města
- **Viditelnost:** veřejné (`public`)
- **Expirace:** neexpiruje
- **Hlavně pro balíky:** 03, 14

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `instance` | text | ano | id uznané instance |
| `scopes` | pole: text | ano |  |
| `validUntil` | text (datetime) | ne |  |

Příklad těla:

```json
{
  "instance": "kralovy-dvur",
  "scopes": [
    "identity",
    "witness"
  ]
}
```

## seznam · `city.beroun.trust.checkpoint`

Podepsaný seznam otisků záznamů, které instance přijala od minulého seznamu. Vydává ho server jednou za minutu. Záznam platí od chvíle, kdy se objevil v seznamu.

- **Klíč v kódu:** `RecordTypes.checkpoint`
- **Kdo smí psát:** instance klíčem města
- **Viditelnost:** veřejné (`public`)
- **Expirace:** neexpiruje
- **Píše jen server.**
- **Hlavně pro balíky:** 14

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `seq` | celé číslo | ano |  |
| `previous` | text (hash) | ne | otisk předchozího seznamu |
| `hashes` | pole: text (hash) | ano |  |

Příklad těla:

```json
{
  "seq": 2,
  "previous": "3e23e8160039594a33894f6564e1b1348bbd7a0088d42c4acb73eeaed59c009d",
  "hashes": [
    "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb"
  ]
}
```

## příspěvek · `city.beroun.feed.post`

Příspěvek do Dění: text, fotky nebo krátké video. „Jen pro kámoše“ je u dospělých jen filtr, ne soukromí. Příspěvky dětí jsou šifrované.

- **Klíč v kódu:** `RecordTypes.post`
- **Kdo smí psát:** člověk od stupně „návštěvník“; za instituci její člen; agent konektor
- **Viditelnost:** veřejné (`public`), šifrované mezi zařízeními (`encrypted`)
- **Expirace:** výchozí 90 dní, nejvýš 365 dní; záznamy města se smí archivovat bez expirace
- **Limit:** 50 za 1 den na autora
- **Hlavně pro balíky:** 05, 13, 14

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `text` | text | ano | nejvýš 3000 znaků |
| `media` | pole: `media` | ne |  |
| `tags` | pole: text | ne |  |
| `friendsOnly` | ano/ne | ne | filtr pro čtenáře, ne soukromí |
| `context` | text | ne | kam patří: instituce, spolek, akce |
| `origin` | `source` | ne |  |
| `lang` | text (language) | ne |  |

Příklad těla:

```json
{
  "text": "Na Plzeňce kvete první sakura.",
  "tags": [
    "jaro"
  ]
}
```

## příběh · `city.beroun.feed.story`

Příspěvek na celou obrazovku. Zmizí nejpozději za 24 hodin.

- **Klíč v kódu:** `RecordTypes.story`
- **Kdo smí psát:** člověk od stupně „návštěvník“; za instituci její člen
- **Viditelnost:** veřejné (`public`), šifrované mezi zařízeními (`encrypted`)
- **Expirace:** výchozí 1 den, nejvýš 1 den
- **Limit:** 30 za 1 den na autora
- **Hlavně pro balíky:** 05

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `text` | text | ne | nejvýš 500 znaků |
| `media` | `media` | ne |  |
| `background` | text | ne | známé hodnoty: accent, river, forest, sun |

Příklad těla:

```json
{
  "text": "Dneska u Berounky",
  "background": "river"
}
```

## reakce · `city.beroun.feed.reaction`

Reakce na jiný záznam: líbí se, díky, „taky mi to vadí“ u závady. Odkazuje na otisk záznamu.

- **Klíč v kódu:** `RecordTypes.reaction`
- **Kdo smí psát:** člověk od stupně „návštěvník“; za instituci její člen
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 365 dní, nejvýš 365 dní; záznamy města se smí archivovat bez expirace
- **Limit:** 500 za 1 den na autora
- **Dotaz podle `subject`:** pole `subject`
- **Hlavně pro balíky:** 05, 06, 08

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `subject` | text (hash) | ano | na co se reaguje |
| `value` | text | ano | známé hodnoty: like, heart, thanks, metoo |

Příklad těla:

```json
{
  "subject": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  "value": "like"
}
```

## recept · `city.beroun.feed.recipe`

Veřejný předpis, ze kterých zdrojů a v jakém pořadí se skládá feed. U dítěte ho podepisuje a zamyká rodič (forIdentity).

- **Klíč v kódu:** `RecordTypes.recipe`
- **Kdo smí psát:** člověk (i anonymní)
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 365 dní, nejvýš 365 dní; záznamy města se smí archivovat bez expirace
- **Limit:** 200 za 1 den na autora
- **Dotaz podle `subject`:** pole `forIdentity`
- **Hlavně pro balíky:** 05, 03

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `sources` | pole: text | ano |  |
| `order` | `newest` \| `endingSoon` | ano |  |
| `forIdentity` | text (did) | ne | dítě, pro které rodič recept nastavuje |
| `locked` | ano/ne | ne |  |

Příklad těla:

```json
{
  "sources": [
    "city",
    "clubs",
    "friends"
  ],
  "order": "newest"
}
```

## štítek · `city.beroun.moderation.label`

Veřejné označení záznamu moderátorem. Záznam nemění. Co se štítkem udělat, rozhoduje aplikace čtenáře. Štítek s „negates“ ruší starší štítek.

- **Klíč v kódu:** `RecordTypes.label`
- **Kdo smí psát:** agent moderátor; za instituci její člen
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 365 dní, nejvýš 365 dní; záznamy města se smí archivovat bez expirace
- **Dotaz podle `subject`:** pole `subject`
- **Hlavně pro balíky:** 12, 05

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `subject` | text (hash) | ano |  |
| `value` | text | ano | známé hodnoty: ok, hide, political, notForKids, insult, threat, nudity, spam |
| `reason` | text | ne | nejvýš 500 znaků |
| `negates` | text (hash) | ne | štítek, který tento ruší |
| `model` | text | ne | verze modelu AI moderátora |

Příklad těla:

```json
{
  "subject": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  "value": "insult",
  "reason": "Osobní urážka.",
  "model": "demo-1"
}
```

## odvolání · `city.beroun.moderation.appeal`

Autor žádá, aby štítek posoudil člověk s rolí moderátora.

- **Klíč v kódu:** `RecordTypes.appeal`
- **Kdo smí psát:** člověk od stupně „návštěvník“; za instituci její člen
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 365 dní, nejvýš 365 dní; záznamy města se smí archivovat bez expirace
- **Limit:** 20 za 1 den na autora
- **Dotaz podle `subject`:** pole `label`
- **Hlavně pro balíky:** 05, 12

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `label` | text (hash) | ano | štítek, proti kterému se autor odvolává |
| `text` | text | ano | nejvýš 1000 znaků |

Příklad těla:

```json
{
  "label": "3e23e8160039594a33894f6564e1b1348bbd7a0088d42c4acb73eeaed59c009d",
  "text": "To nebyla urážka, ale citát z kroniky."
}
```

## stažení · `city.beroun.moderation.takedown`

Stažení nelegálního obsahu, podepsané rolí města, s veřejným důvodem. Server stažený záznam přestane vydávat a smaže jeho tělo i soubory.

- **Klíč v kódu:** `RecordTypes.takedown`
- **Kdo smí psát:** instance klíčem města; za instituci její správce
- **Viditelnost:** veřejné (`public`)
- **Expirace:** neexpiruje
- **Dotaz podle `subject`:** pole `subject`
- **Hlavně pro balíky:** 05, 12

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `subject` | text (hash) | ano |  |
| `reason` | text | ano | nejvýš 1000 znaků |

Příklad těla:

```json
{
  "subject": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  "reason": "Obsah porušuje zákon. Rozhodnutí odboru ze dne 1. 12."
}
```

## smazání autorem · `city.beroun.record.retraction`

Autor vyvolá expiraci vlastního záznamu hned („smazat vlastní příspěvek“). Záznam se přestane zobrazovat a po lhůtě se smaže jako po každé expiraci.

- **Klíč v kódu:** `RecordTypes.retraction`
- **Kdo smí psát:** člověk (i anonymní); za instituci její člen; instance klíčem města; agent konektor; agent moderátor
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 365 dní, nejvýš 365 dní; záznamy města se smí archivovat bez expirace
- **Dotaz podle `subject`:** pole `subject`
- **Hlavně pro balíky:** 05, 06

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `subject` | text (hash) | ano |  |

Příklad těla:

```json
{
  "subject": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb"
}
```

## nabídka · `city.beroun.market.offer`

Jeden typ pro půjčím, daruju, prodám, hledám, spolujízdu, parkování i nabíjení. Veřejně jen hrubý čtverec asi 300 × 300 m (toCoarseArea). Přesné místo jen když ho autor sdílí všem.

- **Klíč v kódu:** `RecordTypes.offer`
- **Kdo smí psát:** člověk od stupně „návštěvník“; za instituci její člen
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 30 dní, nejvýš 30 dní; záznamy města se smí archivovat bez expirace
- **Limit:** 20 za 1 den na autora
- **Dotaz podle polohy:** pole `area`
- **Hlavně pro balíky:** 06, 14

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `kind` | text | ano | známé hodnoty: lend, give, sell, want, ride, parking, charging |
| `title` | text | ano | nejvýš 120 znaků |
| `text` | text | ne | nejvýš 2000 znaků |
| `media` | pole: `media` | ne |  |
| `area` | `point` | ano |  |
| `exactLocationSharing` | `everyone` \| `friends` \| `onRequest` | ano |  |
| `exactLocation` | `point` | ne |  |
| `windows` | pole: `timeRange` | ne |  |
| `conditions` | text | ne | nejvýš 1000 znaků |
| `price` | text | ne | nejvýš 100 znaků |
| `friendsOnly` | ano/ne | ne | filtr pro čtenáře, ne soukromí |
| `charger` | objekt | ne |  |
| `series` | text (hash) | ne | první nabídka řady; prodloužení je nová nabídka se stejnou řadou |

Příklad těla:

```json
{
  "kind": "lend",
  "title": "Půjčím vrtačku",
  "area": {
    "lat": 49964850,
    "lon": 14072100
  },
  "exactLocationSharing": "onRequest",
  "conditions": "Vrátit do neděle."
}
```

## výměna · `city.beroun.market.exchange`

Potvrzení, že domluva proběhla. Píšou ho oba. S kým a co kdo vyměnil, je neveřejné, veřejný je jen počet výměn.

- **Klíč v kódu:** `RecordTypes.exchange`
- **Kdo smí psát:** člověk od stupně „návštěvník“; za instituci její člen
- **Viditelnost:** neveřejné (`private`), šifrované mezi zařízeními (`encrypted`)
- **Expirace:** výchozí 365 dní, nejvýš 365 dní
- **Dotaz podle `subject`:** pole `offer`
- **Hlavně pro balíky:** 06

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `offer` | text (hash) | ano |  |
| `counterpart` | text (did) | ano |  |
| `thanks` | ano/ne | ne | poděkování protistraně |

Příklad těla:

```json
{
  "offer": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  "counterpart": "did:demo:2b9d8c7e6f5a4b3c2d1e0f9a8b7c6d5e"
}
```

## povolenka · `city.beroun.market.permit`

Podepsané právo použít zařízení (nabíječku, parkovací místo) v daném čase. Vydává majitel nabídky.

- **Klíč v kódu:** `RecordTypes.permit`
- **Kdo smí psát:** člověk od stupně „návštěvník“; za instituci její člen
- **Viditelnost:** neveřejné (`private`), šifrované mezi zařízeními (`encrypted`)
- **Expirace:** výchozí podle obsahu, nejvýš 400 dní
- **Dotaz podle `subject`:** pole `offer`
- **Hlavně pro balíky:** 06

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `offer` | text (hash) | ano |  |
| `holder` | text (did) | ano |  |
| `window` | `timeRange` | ano |  |
| `rules` | text | ne | nejvýš 1000 znaků |

Příklad těla:

```json
{
  "offer": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  "holder": "did:demo:2b9d8c7e6f5a4b3c2d1e0f9a8b7c6d5e",
  "window": {
    "from": "2026-12-20T17:00:00.000Z",
    "to": "2026-12-20T20:00:00.000Z"
  }
}
```

## rezervace · `city.beroun.market.reservation`

Žádost o termín u nabídky, například u sdílené nabíječky. Majitel odpoví povolenkou.

- **Klíč v kódu:** `RecordTypes.reservation`
- **Kdo smí psát:** člověk od stupně „návštěvník“
- **Viditelnost:** neveřejné (`private`), šifrované mezi zařízeními (`encrypted`)
- **Expirace:** výchozí podle obsahu, nejvýš 400 dní
- **Dotaz podle `subject`:** pole `offer`
- **Hlavně pro balíky:** 06

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `offer` | text (hash) | ano |  |
| `window` | `timeRange` | ano |  |
| `note` | text | ne | nejvýš 500 znaků |

Příklad těla:

```json
{
  "offer": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  "window": {
    "from": "2026-12-20T17:00:00.000Z",
    "to": "2026-12-20T20:00:00.000Z"
  }
}
```

## obálka zprávy · `city.beroun.message.envelope`

Jedna soukromá zpráva v konverzaci. Obsah nese payload: šifrovaný (encoding mls, viditelnost encrypted), nebo v demu nešifrovaný (encoding plain, viditelnost private). Zprávy mizí po 30 dnech.

- **Klíč v kódu:** `RecordTypes.messageEnvelope`
- **Kdo smí psát:** člověk od stupně „návštěvník“; za instituci její člen; agent Medvěd (asistent)
- **Viditelnost:** neveřejné (`private`), šifrované mezi zařízeními (`encrypted`)
- **Expirace:** výchozí 30 dní, nejvýš 30 dní
- **Limit:** 2000 za 1 den na autora
- **Dotaz podle `subject`:** pole `conversation`
- **Hlavně pro balíky:** 07, 12

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `conversation` | text | ano |  |
| `encoding` | `mls` \| `plain` | ano |  |
| `payload` | text | ano |  |
| `attachments` | pole: `media` | ne |  |

Příklad těla:

```json
{
  "conversation": "c-7f3a",
  "encoding": "plain",
  "payload": "Ahoj, vrtačka je volná."
}
```

## případ · `city.beroun.office.case`

Soukromá konverzace s institucí se stavem otevřeno a uzavřeno. Zprávy v ní jsou obálky zpráv. Uzavřený případ zmizí za 30 dní.

- **Klíč v kódu:** `RecordTypes.case`
- **Kdo smí psát:** člověk od stupně „návštěvník“; za instituci její člen
- **Viditelnost:** neveřejné (`private`), šifrované mezi zařízeními (`encrypted`)
- **Expirace:** výchozí podle obsahu, nejvýš 400 dní
- **Dotaz podle `subject`:** pole `case`
- **Hlavně pro balíky:** 07

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `institution` | text (did) | ano |  |
| `topic` | text | ano | nejvýš 200 znaků |
| `status` | `open` \| `closed` | ano |  |
| `case` | text (hash) | ne | první záznam případu, u změn stavu |
| `assignee` | text (did) | ne |  |

Příklad těla:

```json
{
  "institution": "did:demo:org:5e4d3c2b1a0f9e8d7c6b5a4f3e2d1c0b",
  "topic": "Stavební povolení na pergolu",
  "status": "open"
}
```

## veřejný dotaz · `city.beroun.office.question`

Otázka na instituci s veřejnou odpovědí. Výchozí cesta, jak oslovit úřad.

- **Klíč v kódu:** `RecordTypes.question`
- **Kdo smí psát:** člověk od stupně „návštěvník“
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 365 dní, nejvýš 365 dní; záznamy města se smí archivovat bez expirace
- **Limit:** 20 za 1 den na autora
- **Dotaz podle `subject`:** pole `institution`
- **Hlavně pro balíky:** 07, 12, 13

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `institution` | text (did) | ano |  |
| `title` | text | ano | nejvýš 200 znaků |
| `text` | text | ano | nejvýš 3000 znaků |
| `topic` | text | ne |  |

Příklad těla:

```json
{
  "institution": "did:demo:org:5e4d3c2b1a0f9e8d7c6b5a4f3e2d1c0b",
  "title": "Kdy opraví lávku?",
  "text": "Je zavřená od září."
}
```

## odpověď · `city.beroun.office.answer`

Veřejná odpověď instituce na dotaz, návrh nebo závadu.

- **Klíč v kódu:** `RecordTypes.answer`
- **Kdo smí psát:** za instituci její člen
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 365 dní, nejvýš 365 dní; záznamy města se smí archivovat bez expirace
- **Dotaz podle `subject`:** pole `subject`
- **Hlavně pro balíky:** 07, 09

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `subject` | text (hash) | ano |  |
| `text` | text | ano | nejvýš 5000 znaků |
| `kind` | text | ne | známé hodnoty: answer, forwarded, note |

Příklad těla:

```json
{
  "subject": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  "text": "Oprava začne v březnu."
}
```

## vyhlášení hlasování · `city.beroun.vote.poll`

Instituce zahajuje hlasování: otázka, možnosti, kdo smí hlasovat, od kdy do kdy, kdy výsledky a do kdy odpoví.

- **Klíč v kódu:** `RecordTypes.poll`
- **Kdo smí psát:** za instituci její člen; instance klíčem města
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí podle obsahu; záznamy města se smí archivovat bez expirace
- **Hlavně pro balíky:** 09, 14

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `title` | text | ano | nejvýš 200 znaků |
| `question` | text | ano | nejvýš 1000 znaků |
| `kind` | text | ne | známé hodnoty: weekly, budget, youthBudget, regional, other |
| `options` | pole: objekt | ano |  |
| `mode` | `single` \| `multiple` \| `points` | ano |  |
| `points` | celé číslo | ne |  |
| `eligibility` | objekt | ano |  |
| `opensAt` | text (datetime) | ano |  |
| `closesAt` | text (datetime) | ano |  |
| `resultsAt` | text (datetime) | ne |  |
| `respondBy` | text (datetime) | ne | do kdy instituce připojí „co s tím uděláme“ |

Příklad těla:

```json
{
  "title": "Otázka týdne",
  "question": "Má mít Husovo náměstí víc laviček?",
  "kind": "weekly",
  "options": [
    {
      "id": "yes",
      "label": "Ano"
    },
    {
      "id": "no",
      "label": "Ne"
    }
  ],
  "mode": "single",
  "eligibility": {
    "minTier": "resident",
    "instances": [
      "beroun"
    ]
  },
  "opensAt": "2026-12-20T17:00:00.000Z",
  "closesAt": "2027-03-01T00:00:00.000Z"
}
```

## vydání lístku · `city.beroun.vote.ballotIssuance`

Vydavatel zapíše, že si identita vyzvedla lístek k hlasování. Účast je veřejná, volba ne.

- **Klíč v kódu:** `RecordTypes.ballotIssuance`
- **Kdo smí psát:** agent vydavatel hlasovacích lístků
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 730 dní; záznamy města se smí archivovat bez expirace
- **Dotaz podle `subject`:** pole `poll`
- **Hlavně pro balíky:** 09

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `poll` | text (hash) | ano |  |
| `voter` | text (did) | ano |  |

Příklad těla:

```json
{
  "poll": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  "voter": "did:demo:7c1e0f4b9a2d4e6f8a0b1c2d3e4f5a6b"
}
```

## hlas · `city.beroun.vote.vote`

Odevzdaný hlas bez vazby na člověka. Podepisuje ho jednorázový klíč (autor je ten klíč sám), lístek dokazuje oprávnění. Jak lístek ověřit, doplňuje balík 09.

- **Klíč v kódu:** `RecordTypes.vote`
- **Kdo smí psát:** jednorázový klíč bez identity
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 730 dní; záznamy města se smí archivovat bez expirace
- **Dotaz podle `subject`:** pole `poll`
- **Hlavně pro balíky:** 09

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `poll` | text (hash) | ano |  |
| `choices` | pole: objekt | ano |  |
| `ballot` | text | ano | lístek nebo důkaz oprávnění |

Příklad těla:

```json
{
  "poll": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  "choices": [
    {
      "option": "yes"
    }
  ],
  "ballot": "lístek-7f3a"
}
```

## návrh občanů · `city.beroun.vote.proposal`

Návrh ověřeného člověka, který ostatní veřejně podporují podpisem.

- **Klíč v kódu:** `RecordTypes.proposal`
- **Kdo smí psát:** člověk od stupně „návštěvník“
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 365 dní, nejvýš 365 dní; záznamy města se smí archivovat bez expirace
- **Limit:** 5 za 1 den na autora
- **Hlavně pro balíky:** 09

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `title` | text | ano | nejvýš 200 znaků |
| `text` | text | ano | nejvýš 5000 znaků |
| `media` | pole: `media` | ne |  |

Příklad těla:

```json
{
  "title": "Pítko na Městské hoře",
  "text": "V létě tam chybí voda."
}
```

## podpis návrhu · `city.beroun.vote.proposalSignature`

Veřejná podpora návrhu občanů.

- **Klíč v kódu:** `RecordTypes.proposalSignature`
- **Kdo smí psát:** člověk od stupně „návštěvník“
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 365 dní, nejvýš 365 dní; záznamy města se smí archivovat bez expirace
- **Dotaz podle `subject`:** pole `proposal`
- **Hlavně pro balíky:** 09

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `proposal` | text (hash) | ano |  |

Příklad těla:

```json
{
  "proposal": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb"
}
```

## závazek „co s tím uděláme“ · `city.beroun.vote.commitment`

Instituce připojí k hlasování nebo návrhu, co s výsledkem udělá a do kdy. Chybějící závazek po termínu je veřejný dluh.

- **Klíč v kódu:** `RecordTypes.commitment`
- **Kdo smí psát:** za instituci její člen
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 730 dní; záznamy města se smí archivovat bez expirace
- **Dotaz podle `subject`:** pole `subject`
- **Hlavně pro balíky:** 09

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `subject` | text (hash) | ano |  |
| `text` | text | ano | nejvýš 3000 znaků |
| `status` | `planned` \| `inProgress` \| `done` \| `declined` | ano |  |
| `dueAt` | text (datetime) | ne |  |

Příklad těla:

```json
{
  "subject": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  "text": "Lavičky přibudou do května.",
  "status": "planned",
  "dueAt": "2027-03-01T00:00:00.000Z"
}
```

## akce · `city.beroun.community.event`

Akce v kalendáři. Zmizí den po konání.

- **Klíč v kódu:** `RecordTypes.event`
- **Kdo smí psát:** člověk od stupně „návštěvník“; za instituci její člen; agent konektor
- **Viditelnost:** veřejné (`public`), neveřejné (`private`)
- **Expirace:** výchozí podle obsahu, nejvýš 800 dní; záznamy města se smí archivovat bez expirace
- **Limit:** 50 za 1 den na autora
- **Hlavně pro balíky:** 10, 04, 13, 11

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `title` | text | ano | nejvýš 200 znaků |
| `text` | text | ne | nejvýš 5000 znaků |
| `startsAt` | text (datetime) | ano |  |
| `endsAt` | text (datetime) | ne |  |
| `place` | objekt | ne |  |
| `audience` | pole: text | ne |  |
| `media` | pole: `media` | ne |  |
| `source` | `source` | ne |  |

Příklad těla:

```json
{
  "title": "Vánoční trhy",
  "startsAt": "2026-12-20T17:00:00.000Z",
  "endsAt": "2026-12-20T20:00:00.000Z",
  "place": {
    "name": "Husovo náměstí"
  }
}
```

## účast · `city.beroun.community.attendance`

„Jdu taky“ u akce, nebo docházka na tréninku (participant: koho se týká, trenér nebo rodič píše za dítě).

- **Klíč v kódu:** `RecordTypes.attendance`
- **Kdo smí psát:** člověk od stupně „návštěvník“; za instituci její člen
- **Viditelnost:** veřejné (`public`), neveřejné (`private`)
- **Expirace:** výchozí 365 dní, nejvýš 365 dní; záznamy města se smí archivovat bez expirace
- **Dotaz podle `subject`:** pole `event`
- **Hlavně pro balíky:** 10

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `event` | text (hash) | ano |  |
| `status` | text | ano | známé hodnoty: going, notGoing, present, absent, excused |
| `participant` | text (did) | ne |  |

Příklad těla:

```json
{
  "event": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  "status": "going"
}
```

## spolek · `city.beroun.community.club`

Prostor spolku: popis, nábor, role. Spolek sám je instituce, tenhle záznam je jeho veřejná stránka.

- **Klíč v kódu:** `RecordTypes.club`
- **Kdo smí psát:** za instituci její člen
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 365 dní; záznamy města se smí archivovat bez expirace
- **Dotaz podle `subject`:** pole `institution`
- **Hlavně pro balíky:** 10

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `institution` | text (did) | ano |  |
| `description` | text | ano | nejvýš 5000 znaků |
| `recruiting` | ano/ne | ano |  |
| `roles` | pole: text | ne |  |
| `media` | pole: `media` | ne |  |

Příklad těla:

```json
{
  "institution": "did:demo:org:5e4d3c2b1a0f9e8d7c6b5a4f3e2d1c0b",
  "description": "Fotbal pro děti od šesti let.",
  "recruiting": true
}
```

## přihláška · `city.beroun.community.enrollment`

Žádost o členství ve spolku („chci se přidat“) nebo přihláška dítěte do oddílu, kroužku či na tábor. Píše rodič (přihlásit, odhlásit, zaplatit naoko) a spolek (přijmout, zamítnout). Stav určuje poslední záznam spolku a poslední záznam žadatele. Vidí ji jen žadatel, rodič a spolek.

- **Klíč v kódu:** `RecordTypes.enrollment`
- **Kdo smí psát:** člověk od stupně „návštěvník“; za instituci její člen
- **Viditelnost:** neveřejné (`private`)
- **Expirace:** výchozí 365 dní, nejvýš 365 dní
- **Limit:** 40 za 1 den na autora
- **Dotaz podle `subject`:** pole `institution`
- **Hlavně pro balíky:** 10

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `institution` | text (did) | ano | spolek |
| `applicant` | text (did) | ano | kdo žádá: dospělý sám, nebo rodič dítěte |
| `course` | text (hash) | ne | kroužek nebo tábor (akce); bez něj jde o oddíl jako celek |
| `child` | text (did) | ne | dítě; bez něj se hlásí sám autor |
| `status` | `applied` \| `withdrawn` \| `accepted` \| `rejected` | ano |  |
| `paid` | ano/ne | ne | platba je v demu naoko |
| `note` | text | ne | nejvýš 500 znaků |

Příklad těla:

```json
{
  "institution": "did:demo:org:5e4d3c2b1a0f9e8d7c6b5a4f3e2d1c0b",
  "applicant": "did:demo:7c1e0f4b9a2d4e6f8a0b1c2d3e4f5a6b",
  "status": "applied",
  "child": "did:demo:2b9d8c7e6f5a4b3c2d1e0f9a8b7c6d5e"
}
```

## nabídka dobrovolnické práce · `city.beroun.community.volunteerShift`

Berounské hodiny: instituce nebo spolek nabízí práci (co, kdy, kolik hodin). Zájemce se hlásí záznamem účasti. Hodiny se počítají až po potvrzení pořadatelem.

- **Klíč v kódu:** `RecordTypes.volunteerShift`
- **Kdo smí psát:** za instituci její člen
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí podle obsahu, nejvýš 400 dní; záznamy města se smí archivovat bez expirace
- **Limit:** 30 za 1 den na autora
- **Hlavně pro balíky:** 10

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `title` | text | ano | nejvýš 200 znaků |
| `text` | text | ne | nejvýš 2000 znaků |
| `startsAt` | text (datetime) | ano |  |
| `hours` | celé číslo | ano |  |
| `place` | text | ne | nejvýš 200 znaků |

Příklad těla:

```json
{
  "title": "Úklid břehu Berounky",
  "startsAt": "2026-12-20T17:00:00.000Z",
  "hours": 3
}
```

## potvrzení hodin · `city.beroun.community.hoursConfirmation`

Pořadatel potvrdí, že dobrovolník odpracoval hodiny. Teprve tohle potvrzení je kredit na účtu. Vidí ho dobrovolník a instituce.

- **Klíč v kódu:** `RecordTypes.hoursConfirmation`
- **Kdo smí psát:** za instituci její člen
- **Viditelnost:** neveřejné (`private`)
- **Expirace:** neexpiruje
- **Limit:** 200 za 1 den na autora
- **Dotaz podle `subject`:** pole `shift`
- **Hlavně pro balíky:** 10

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `shift` | text (hash) | ano | nabídka práce |
| `volunteer` | text (did) | ano |  |
| `hours` | celé číslo | ano |  |

Příklad těla:

```json
{
  "shift": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  "volunteer": "did:demo:7c1e0f4b9a2d4e6f8a0b1c2d3e4f5a6b",
  "hours": 3
}
```

## výměna kreditu · `city.beroun.community.rewardRedemption`

Člověk vymění hodiny za odměnu od města (vstup na bazén, do muzea). Vznikne karta s kódem. Odměna je v demu naoko.

- **Klíč v kódu:** `RecordTypes.rewardRedemption`
- **Kdo smí psát:** člověk od stupně „návštěvník“
- **Viditelnost:** neveřejné (`private`)
- **Expirace:** neexpiruje
- **Limit:** 30 za 1 den na autora
- **Hlavně pro balíky:** 10

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `reward` | text | ano |  |
| `hours` | celé číslo | ano |  |
| `cardCode` | text | ano |  |

Příklad těla:

```json
{
  "reward": "bazen",
  "hours": 5,
  "cardCode": "BH-4F7K-92QD"
}
```

## výzva · `city.beroun.community.challenge`

Úkol ve skutečném světě, za který se dostávají odznaky.

- **Klíč v kódu:** `RecordTypes.challenge`
- **Kdo smí psát:** za instituci její člen; instance klíčem města
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 365 dní; záznamy města se smí archivovat bez expirace
- **Hlavně pro balíky:** 10

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `title` | text | ano | nejvýš 200 znaků |
| `text` | text | ano | nejvýš 3000 znaků |
| `badges` | pole: objekt | ano |  |
| `startsAt` | text (datetime) | ne |  |
| `endsAt` | text (datetime) | ne |  |

Příklad těla:

```json
{
  "title": "Berounské vyhlídky",
  "text": "Najdi pět vyhlídek nad městem.",
  "badges": [
    {
      "id": "hora",
      "title": "Městská hora"
    }
  ]
}
```

## odznak · `city.beroun.community.badge`

Odznak, který si člověk zapsal skenem podepsaného kódu pořadatele nebo místa. Kód je v záznamu jako důkaz. Anonymní identita odznaky sbírá a po ověření jí zůstanou.

- **Klíč v kódu:** `RecordTypes.badge`
- **Kdo smí psát:** člověk (i anonymní)
- **Viditelnost:** veřejné (`public`), neveřejné (`private`)
- **Expirace:** neexpiruje
- **Limit:** 100 za 1 den na autora
- **Dotaz podle `subject`:** pole `challenge`
- **Hlavně pro balíky:** 10

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `issuer` | text (did) | ano | pořadatel nebo místo, které kód podepsalo |
| `badge` | text | ano |  |
| `challenge` | text (hash) | ne |  |
| `code` | text | ano |  |
| `public` | ano/ne | ne | zobrazit ve sbírce na profilu |

Příklad těla:

```json
{
  "issuer": "did:demo:org:5e4d3c2b1a0f9e8d7c6b5a4f3e2d1c0b",
  "badge": "hora",
  "challenge": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  "code": "eyJraW5kIjoiZnJpZW5kIn0.c2lnbmF0dXJl.did:key:z6Mkef5NMsdout7Ghx81E33anCd2oKmF1VxSht47S1Sd3FPJ"
}
```

## hlášení závady · `city.beroun.city.defect`

Závada ve městě s přesným místem závady (ne polohou člověka), druhem, popisem a fotkou.

- **Klíč v kódu:** `RecordTypes.defect`
- **Kdo smí psát:** člověk od stupně „návštěvník“
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 365 dní, nejvýš 365 dní; záznamy města se smí archivovat bez expirace
- **Limit:** 30 za 1 den na autora
- **Dotaz podle polohy:** pole `location`
- **Hlavně pro balíky:** 08

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `kind` | text | ano | známé hodnoty: road, light, waste, greenery, playground, vandalism, other |
| `text` | text | ano | nejvýš 1000 znaků |
| `location` | `point` | ano |  |
| `media` | pole: `media` | ne |  |

Příklad těla:

```json
{
  "kind": "light",
  "text": "Nesvítí lampa u lávky.",
  "location": {
    "lat": 49963900,
    "lon": 14072000
  }
}
```

## stav závady · `city.beroun.city.defectStatus`

Instituce závadu převzala nebo vyřešila, s veřejnou odpovědí.

- **Klíč v kódu:** `RecordTypes.defectStatus`
- **Kdo smí psát:** za instituci její člen
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 365 dní, nejvýš 365 dní; záznamy města se smí archivovat bez expirace
- **Dotaz podle `subject`:** pole `defect`
- **Hlavně pro balíky:** 08

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `defect` | text (hash) | ano |  |
| `status` | `reported` \| `accepted` \| `resolved` | ano |  |
| `text` | text | ne | nejvýš 1000 znaků |

Příklad těla:

```json
{
  "defect": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  "status": "accepted",
  "text": "Technické služby to mají v plánu na zítra."
}
```

## krizové upozornění · `city.beroun.city.alert`

Upozornění města: informace, pozor, nebezpečí. Platí do své expirace. Ukáže se nad vším v aplikaci i na displeji.

- **Klíč v kódu:** `RecordTypes.alert`
- **Kdo smí psát:** instance klíčem města; za instituci její člen
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 1 den, nejvýš 30 dní
- **Hlavně pro balíky:** 08, 14

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `level` | `info` \| `warning` \| `danger` | ano |  |
| `title` | text | ano | nejvýš 120 znaků |
| `text` | text | ano | nejvýš 2000 znaků |
| `area` | text | ne | nejvýš 200 znaků |

Příklad těla:

```json
{
  "level": "warning",
  "title": "Vysoká hladina Berounky",
  "text": "Nechoď k řece."
}
```

## místo · `city.beroun.geo.place`

Místo na mapě: zajímavost, hřiště, parkoviště, nabíječka, místo průvodce. Se zdrojem, pokud je převzaté.

- **Klíč v kódu:** `RecordTypes.place`
- **Kdo smí psát:** agent konektor; instance klíčem města; za instituci její člen
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 365 dní; záznamy města se smí archivovat bez expirace
- **Dotaz podle polohy:** pole `location`
- **Hlavně pro balíky:** 04, 11, 08

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `name` | text | ano | nejvýš 200 znaků |
| `kind` | text | ano |  |
| `location` | `point` | ano |  |
| `municipality` | text | ne | nejvýš 100 znaků |
| `text` | text | ne | nejvýš 5000 znaků |
| `url` | text (uri) | ne |  |
| `groups` | pole: text | ne |  |
| `media` | pole: `media` | ne |  |
| `source` | `source` | ne |  |

Příklad těla:

```json
{
  "name": "Městská hora",
  "kind": "viewpoint",
  "location": {
    "lat": 49963900,
    "lon": 14072000
  },
  "municipality": "Beroun"
}
```

## převzatý obsah · `city.beroun.content.imported`

Položka převzatá z webu města nebo z otevřených dat: aktualita, stránka, položka úřední desky. Vždy se zdrojem a odkazem. U úřední desky jen název a odkaz.

- **Klíč v kódu:** `RecordTypes.imported`
- **Kdo smí psát:** agent konektor
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 365 dní; záznamy města se smí archivovat bez expirace
- **Hlavně pro balíky:** 04, 12, 13

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `kind` | text | ano | známé hodnoty: news, page, lifeSituation, form, contact, board, resolution, openData |
| `title` | text | ano | nejvýš 300 znaků |
| `url` | text (uri) | ano |  |
| `source` | `source` | ano |  |
| `summary` | text | ne | nejvýš 1000 znaků |
| `text` | text | ne | nejvýš 50000 znaků |
| `publishedAt` | text (datetime) | ne |  |
| `lang` | text (language) | ne |  |

Příklad těla:

```json
{
  "kind": "news",
  "title": "Uzavírka Husova náměstí",
  "url": "https://example.org/aktuality/uzavirka",
  "source": {
    "name": "Web města (příklad)",
    "url": "https://example.org/",
    "fetchedAt": "2026-12-20T17:00:00.000Z"
  }
}
```

## ukázkový záznam · `city.beroun.demo.note`

Krátký text z ukázkové funkce. Slouží jako vzor pro ostatní balíky a k ověření celé cesty záznamu. Zmizí za den.

- **Klíč v kódu:** `RecordTypes.note`
- **Kdo smí psát:** člověk (i anonymní)
- **Viditelnost:** veřejné (`public`)
- **Expirace:** výchozí 1 den, nejvýš 1 den; záznamy města se smí archivovat bez expirace
- **Limit:** 200 za 1 hodinu na autora
- **Hlavně pro balíky:** 01, 02

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `text` | text | ano | nejvýš 280 znaků |

Příklad těla:

```json
{
  "text": "Ahoj, Berouně!"
}
```

## parkovací lístek · `city.beroun.wallet.parkingTicket`

Lístek na parkování ve městě: zóna, SPZ, od kdy do kdy a cena. Prodloužení je nový lístek, který odkazuje na předchozí. V demu se neplatí skutečně.

- **Klíč v kódu:** `RecordTypes.parkingTicket`
- **Kdo smí psát:** člověk od stupně „návštěvník“
- **Viditelnost:** neveřejné (`private`)
- **Expirace:** výchozí podle obsahu, nejvýš 90 dní
- **Limit:** 60 za 1 den na autora
- **Hlavně pro balíky:** 08

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `zone` | text | ano |  |
| `plate` | text | ano |  |
| `startsAt` | text (datetime) | ano |  |
| `endsAt` | text (datetime) | ano |  |
| `amount` | celé číslo | ano | cena v Kč, v demu naoko |
| `extends` | text (hash) | ne | lístek, který toto prodlužuje |

Příklad těla:

```json
{
  "zone": "A",
  "plate": "1AB 2345",
  "startsAt": "2026-12-20T17:00:00.000Z",
  "endsAt": "2026-12-20T20:00:00.000Z",
  "amount": 60
}
```

## zaplacený poplatek · `city.beroun.wallet.feePayment`

Zaplacený místní poplatek (pes, odpad) za období. V demu se neplatí skutečně, záznam jen ukazuje, že tlačítko „zaplatit“ proběhlo.

- **Klíč v kódu:** `RecordTypes.feePayment`
- **Kdo smí psát:** člověk od stupně „bydlí v Berouně“
- **Viditelnost:** neveřejné (`private`)
- **Expirace:** výchozí 1095 dní, nejvýš 1095 dní
- **Limit:** 30 za 1 den na autora
- **Hlavně pro balíky:** 08

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `fee` | `dog` \| `waste` | ano |  |
| `period` | text | ano | například rok 2026 |
| `amount` | celé číslo | ano | částka v Kč, v demu naoko |
| `note` | text | ne | nejvýš 200 znaků |

Příklad těla:

```json
{
  "fee": "dog",
  "period": "2026",
  "amount": 200
}
```

## průkazka · `city.beroun.wallet.card`

Karta v peněžence: průkazka do knihovny nebo vstup. Kód k ukázání vzniká v telefonu. V demu kartu nevydává knihovna ani provozovatel, přidáš si ji sám.

- **Klíč v kódu:** `RecordTypes.walletCard`
- **Kdo smí psát:** člověk od stupně „bydlí v Berouně“
- **Viditelnost:** neveřejné (`private`)
- **Expirace:** výchozí 365 dní, nejvýš 1825 dní
- **Limit:** 20 za 1 den na autora
- **Hlavně pro balíky:** 08

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `kind` | `library` \| `entry` | ano |  |
| `title` | text | ano | nejvýš 100 znaků |
| `number` | text | ano | číslo karty, v demu vymyšlené |
| `issuer` | text | ne | nejvýš 100 znaků |
| `validTo` | text (datetime) | ne |  |

Příklad těla:

```json
{
  "kind": "library",
  "title": "Městská knihovna",
  "number": "DEMO-0001"
}
```

## průběh nabíjení · `city.beroun.market.usage`

Co se stalo na sdílené nabíječce po ověření povolenky: začalo, skončilo (se spotřebou a částkou) a majitel potvrdil zaplacení. Podepisuje majitel nabíječky (v demu ji hraje virtuální nabíječka pod jeho klíčem). Platí poslední záznam k povolence.

- **Klíč v kódu:** `RecordTypes.usage`
- **Kdo smí psát:** člověk od stupně „návštěvník“; za instituci její člen
- **Viditelnost:** neveřejné (`private`), šifrované mezi zařízeními (`encrypted`)
- **Expirace:** výchozí 365 dní, nejvýš 365 dní
- **Dotaz podle `subject`:** pole `offer`
- **Hlavně pro balíky:** 06

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `offer` | text (hash) | ano |  |
| `permit` | text (hash) | ano | povolenka, podle které se nabíjelo |
| `holder` | text (did) | ano | řidič |
| `status` | `started` \| `ended` \| `paid` | ano |  |
| `startedAt` | text (datetime) | ne |  |
| `endedAt` | text (datetime) | ne |  |
| `energyWh` | celé číslo | ne | spotřeba ve watthodinách |
| `amount` | celé číslo | ne | částka v haléřích |
| `paymentCode` | text | ne | česká QR platba (SPD) na účet majitele |

Příklad těla:

```json
{
  "offer": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  "permit": "3e23e8160039594a33894f6564e1b1348bbd7a0088d42c4acb73eeaed59c009d",
  "holder": "did:demo:2b9d8c7e6f5a4b3c2d1e0f9a8b7c6d5e",
  "status": "ended",
  "startedAt": "2026-12-20T17:00:00.000Z",
  "endedAt": "2026-12-20T20:00:00.000Z",
  "energyWh": 12400,
  "amount": 8680,
  "paymentCode": "SPD*1.0*ACC:CZ6508000000192000145399*AM:86.80*CC:CZK*MSG:Nabijeni (demo)"
}
```

## nahlášení nabídky · `city.beroun.market.report`

Člověk nahlásí nabídku moderátorům. Neveřejné, čte ho jen autor nahlášení. Moderátorský pohled na hlášení patří balíkům moderace.

- **Klíč v kódu:** `RecordTypes.marketReport`
- **Kdo smí psát:** člověk od stupně „návštěvník“
- **Viditelnost:** neveřejné (`private`)
- **Expirace:** výchozí 90 dní, nejvýš 365 dní
- **Limit:** 20 za 1 den na autora
- **Dotaz podle `subject`:** pole `subject`
- **Hlavně pro balíky:** 06, 05

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `subject` | text (hash) | ano | nahlášená nabídka |
| `reason` | `scam` \| `dangerous` \| `business` \| `inappropriate` \| `other` | ano |  |
| `text` | text | ne | nejvýš 500 znaků |

Příklad těla:

```json
{
  "subject": "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  "reason": "scam",
  "text": "Chce platbu předem a nechce se potkat."
}
```

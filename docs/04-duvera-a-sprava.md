# Důvěra a správa

Stav: domluveno, pokud není uvedeno jinak.

## Řetěz podpisů

Všechno se dá ověřit řetězem podpisů od klíče města. Klíče uživatelů nemá nikdo jiný než uživatelé.

```
Klíč města
├── Pověření provozovatele (90 dní, kdykoli odvolatelné)
│   ├── příjem záznamů a podepsané seznamy
│   ├── ověřovací služba
│   ├── vydavatel hlasovacích lístků
│   └── AI moderátor a konektory
├── Instituce (správce jmenuje město)
│   ├── členové s rolemi
│   └── úřední zařízení
└── Šifrování neveřejných dat

Mimo řetěz města, nezávisle:
├── Svědci (spolupodepisují seznamy)
├── Druhý vydavatel hlasovacích lístků
└── Uživatelé (vlastní klíče v zařízeních)
```

## Klíč města

- Drží ho několik lidí. Jejich počet i to, kolik jich musí podepsat, je nastavitelné.
- Používají levné hardwarové tokeny typu YubiKey.
- Tokeny i držitelé jsou vyměnitelní jasně daným postupem.
- Papírová záloha patří do trezoru.

Z průzkumu: tokeny neumějí prahovou kryptografii, takže jde o prosté podpisy m z n podle standardu TUF. Držitelů má být aspoň o dva víc, než kolik jich musí podepsat, jinak ztráta pár tokenů znemožní vydat nový klíč.

## Pověření provozovatele

- Město podepisuje provozovateli pověření na **90 dní** a obnovuje ho.
- Odebrat ho jde dvěma způsoby: neprodloužením, nebo podepsaným odvoláním.
- Odvolání leží na několika místech, která klienti znají předem.
- Krátká platnost je pojistka pro případ, že by se odvolání k někomu nedoneslo.

## Co provozovatel může a nemůže

| Nemůže | Mohl by |
|---|---|
| číst soukromé zprávy | mazat data na úložištích, která platí |
| psát za uživatele | zadržovat nové záznamy |
| padělat záznamy | pokusit se přepsat historii |

Proti pravému sloupci jsou tři pojistky:

- **Studená kopie města** na úložišti, kde provozovatel nemůže mazat.
- **Svědci.** Nezávislé strany, například škola, knihovna nebo sousední město, spolupodepisují každý seznam. Tichý přepis historie by vyžadoval, aby lhali všichni. Mají být aspoň dva.
- **Paměť klientů.** Aplikace si pamatuje poslední seznam a starší verzi odmítne.

## Výměna provozovatele

**Po dobrém:** město podepíše pověření novému provozovateli. Ten spustí úlohy z tohoto repozitáře nad stejnými úložišti a vydá nový rozcestník. Klienti přejdou sami, protože věří řetězu od klíče města, ne adrese.

**Po zlém:** město vydá odvolání. Data jsou ve studené kopii a u svědků, nový provozovatel pokračuje od posledního potvrzeného seznamu.

## Neveřejná data

Otisky proti duplicitním účtům a roky narození leží zašifrované klíčem města. Odvolaný provozovatel je tak nemůže odnést jako rukojmí.

## Co odolné není

- **Doména a účty v obchodech s aplikacemi.** Kdo je drží, má skutečnou moc. Musí patřit městu.
- **Upozornění přes Apple a Google.** Proto je plnohodnotnou cestou web.
- **Ztráta všech částí klíče města.** Pomůže jen aktualizace aplikací.

## Otevřenost jako pojistka

Licence vynutí jen zveřejnění upraveného kódu. To, že se provozovatel chová transparentně, vynucuje technika: bez veřejných seznamů a svědků klienti instanci neuvěří. K tomu patří ochranná známka a veřejná pravidla instance. Stav: návrh.

Podrobnosti a zdroje: [průzkum identity a klíčů](pruzkum/technologie-identita-a-klice.md), [průzkum protokolu a jádra](pruzkum/technologie-protokol-a-jadro.md).

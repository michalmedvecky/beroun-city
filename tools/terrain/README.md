# Vrstevnice Berouna

Nástroj stáhne výškopis údolí Berounky a Litavky kolem Berouna a spočítá z něj vrstevnice, které demo kreslí nahoře na webu a v přehledu dne.

- Zdroj: ČÚZK, digitální model reliéfu 5. generace (DMR 5G), služba `ags.cuzk.gov.cz/arcgis2/rest/services/dmr5g/ImageServer`. Licence CC BY 4.0, uvádět „ČÚZK“.
- Výřez: asi 6,2 × 4,1 km, sever nahoře, mřížka 12 m, vyhlazená. Vrstevnice po 5 m, bez převýšení.
- Výstup: `apps/web/src/visual/terrain/topo.json` (mapa) a `contours.svg` (jemný vzor na dlaždice a obálky).

Spuštění z kořene repozitáře (potřebuje přístup na `ags.cuzk.gov.cz`):

```
pnpm terrain
```

Výstup je v gitu, takže běžná stavba dema síť nepotřebuje. Spouštěj jen při změně výřezu nebo hustoty vrstevnic.

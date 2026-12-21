# Vzhled „Krajina Berounky“

Prosinec 2026. Demo působilo jako polotovar. Ze tří navržených směrů (Městský plakát, Krajina Berounky, Sousedská nástěnka) vybral zadavatel Krajinu Berounky. První verze s kreslenou krajinou a postavičkou Medvěda mu připadala „pohádková, jako z levné hry“; chtěl spíš artwork ze skutečných kontur Berouna. Panorama s převýšeným terénem zase vypadalo jako hory („Beroun není horské město“). Zůstala proto vrstevnicová mapa údolí ve skutečném měřítku.

## Co platí

- Barvy, písma a zaoblení jsou jen v `packages/ui/src/styles/tokens.css`. Klasický vzhled je den, obrázkový je stejná mapa v noci.
- Písma Fraunces (nadpisy h1 a h2) a Figtree (text) jsou balíčky `@fontsource-variable`, servíruje je náš server. Žádné Google Fonts.
- Ikony jsou čárové kresby v `packages/ui/src/components/Icon.tsx`. Registr funkcí, role a starší místa dál nesou emoji; `Glyph` je převede na ikonu, kde ji máme, jinak ukáže emoji. Medvěd je ikona, ne postavička.
- Vrstevnice počítá `tools/terrain` (`pnpm terrain`) z výškopisu ČÚZK DMR 5G (CC BY 4.0). Výstup `apps/web/src/visual/terrain/topo.json` a `contours.svg` je v gitu, protože jsou to otevřená data se svolnou licencí, ne převzatý obsah webu města. U mapy je vždy uveden zdroj.
- Mapa (`apps/web/src/visual/Landscape.tsx`) má barvy natvrdo, stejně jako fotka má své pixely. Nejsou to barvy rozhraní. Bez převýšení: měřítko výšek odpovídá skutečnosti.
- Záplava je jen náznak: při výstraze na hladinu Berounky se pásma do 220 m obarví jako voda. Není to model povodně a rentgen to říká.

## Otevřené otázky

- Emoji zůstala hlouběji ve funkcích (druhy závad, odznaky, role, displej). Projít a nahradit postupně.
- Skutečná záplavová území (Q100 od Povodí Vltavy) by šla místo náznaku vykreslit z otevřených dat. Rozhoduje zadavatel.

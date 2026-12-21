# Vzhled „Krajina Berounky“

Prosinec 2026. Demo působilo jako polotovar. Ze tří navržených směrů (Městský plakát, Krajina Berounky, Sousedská nástěnka) vybral zadavatel Krajinu Berounky a chtěl ji výraznější. Přibyla kreslená krajina, Medvěd jako postavička a teplejší akcent.

## Co platí

- Barvy, písma a zaoblení jsou jen v `packages/ui/src/styles/tokens.css`. Klasický vzhled je den, obrázkový je stejná krajina v noci.
- Písma Fraunces (nadpisy h1 a h2) a Figtree (text) jsou balíčky `@fontsource-variable`, servíruje je náš server. Žádné Google Fonts.
- Ikony jsou čárové kresby v `packages/ui/src/components/Icon.tsx`. Registr funkcí, role a starší místa dál nesou emoji; `Glyph` je převede na ikonu, kde ji máme, jinak ukáže emoji.
- Kreslená krajina (`apps/web/src/visual/Landscape.tsx`) a Medvěd (`Bear.tsx`) mají barvy kresby natvrdo, stejně jako fotka má své pixely. Nejsou to barvy rozhraní.

## Otevřené otázky

- Sníh a déšť krajina umí, ale demo nemá zdroj předpovědi, takže je samo nezapíná. Zapojit předpověď (například ČHMÚ nebo Open-Meteo přes server)? Rozhoduje zadavatel.
- Medvěd je zatím jen u asistenta a v odkazu „Zeptej se Medvěda“. Prázdné stavy a oslava odznaku jsou další krok.
- Emoji zůstala hlouběji ve funkcích (druhy závad, odznaky, role, displej). Projít a nahradit postupně.

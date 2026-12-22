# Vzhled „Linka města“

Prosinec 2026. Demo působilo jako polotovar. Cesta k dnešnímu vzhledu: tři směry (Městský plakát, Krajina Berounky, Sousedská nástěnka), pak kreslená krajina s postavičkou Medvěda („pohádková, jako z levné hry“), panorama a vrstevnice z výškopisu ČÚZK (hory, pak „hnus“), čtyři nové směry. Zadavatel vybral linku města podle skutečné fotky a z barevných variant akvarel.

## Co platí

- Nahoře na webu a v přehledu dne je kresba Husova náměstí s Plzeňskou bránou, Slavií a Městskou horou (`apps/web/src/visual/Townscape.tsx`, čáry a plochy v `square.ts`). Je obkreslená přes fotku, nic není vymyšlené, jen vynechané (auta, lampy, reklamy). Slavie v kresbě zůstává, je skutečná.
- Licence: předloha je fotka „Husovo náměstí a Plzeňská brána“ od VitVit, Wikimedia Commons, CC BY-SA 4.0. Kresba je odvozené dílo pod stejnou licencí. Autor a licence jsou vidět pod kresbou na webu a v rentgenu.
- Ráno a ve dne je akvarel (inkoust na papíře, barevné skvrny mírně přetékají). Od 15 h a v obrázkovém vzhledu je podvečer: fialovo-oranžové nebe a rozsvícená okna.
- Barvy rozhraní jsou jen v `packages/ui/src/styles/tokens.css` a ladí s kresbou: klasický vzhled papír, inkoust a cihlová, obrázkový vzhled podvečerní fialová se zlatou. Barvy kresby jsou natvrdo, stejně jako fotka má své pixely.
- Písma Fraunces (nadpisy h1 a h2) a Figtree (text) jsou balíčky `@fontsource-variable`, servíruje je náš server. Žádné Google Fonts.
- Ikony jsou čárové kresby v `packages/ui/src/components/Icon.tsx`. `Glyph` převede emoji z registru na ikonu, kde ji máme. Medvěd je ikona, ne postavička.

## Otevřené otázky

- Další motivy ve stejném stylu (radnice, Pražská brána, výhled z Městské hory) by se mohly střídat. Rozhoduje zadavatel.
- Emoji zůstala hlouběji ve funkcích (druhy závad, odznaky, role, displej). Projít a nahradit postupně.
- Ikony aplikace jsou ještě v zeleno-modré barvě předchozího směru.

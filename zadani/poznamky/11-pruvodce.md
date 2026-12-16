# Poznámky k balíku 11: Průvodce okresem

## Rozhodnutí a odchylky od zadání

- **Místa nejsou záznamy.** Zadání říká „převeď do záznamů“. Místa, výlety a texty jsou kurátorský obsah, který musí jít offline a načíst se rychle, proto leží jako `apps/web/src/features/guide/content/places.json` a `trips.json` a jsou součástí klienta. Texty jsou vlastní (licence repozitáře), fotky jen odkazem na Commons. V ostrém provozu by místa byla veřejné záznamy `city.beroun.geo.place` (schéma už je); převod je mechanický. **Otázka na zadavatele:** mají se místa v demu zapisovat i jako záznamy (aby je viděl Medvěd z balíku 12 a mapa dne)?
- **Uložení je jen v zařízení** (localStorage). Neukládá se jako soukromý záznam.
- **Oficiální stránky** jsem uvedl jen tam, kde adresu potvrdil průzkum nebo ji znám jistě (Karlštejn, muzeum, infocentrum, aquapark, MKC). U ostatních je odkaz jen na Wikimedia Commons a Wikipedii, nic jsem nehádal. Je potřeba doplnit.
- **Otevírací doby a ceny** v průvodci nejsou (zadání: naoko bez ověřeného zdroje, jen odkaz).
- **Poloha.** U 38 míst je z Commons (kategorie nebo medián souborů), u 7 je odhad a stránka to říká. Přesnější polohu dá import `places` z OSM (balík 04).
- **Trasy na mapě** jsou čárkovaná spojnice zastávek, ne skutečná stezka. Skutečné trasy by dal import OSM (v sandboxu nešel spustit).
- **Délka výletu** je odhad ze vzdušné čáry ×1,25, doba je odhad autora.
- **Fotky.** Čtyři místa nemají fotku z Commons (Žebrák muzeum, aquapark, kino, keramika) a jedna fotka byla vyřazena, protože Commons u ní neuvádí autora. Náhled má 500 px (standardní velikost Commons). Prohlížeč je načítá přímo z upload.wikimedia.org, takže Wikimedia vidí IP návštěvníka; **otázka:** nechceme je raději cachovat na serveru? Server proto v CSP povoluje tento jediný cizí host.
- **Němčina**: přepínač je, tlačítko DE je zatím vypnuté, texty chybí.
- **Medvěd (balík 12):** vstup „Zeptej se Medvěda“ odkazuje na `/app/medved?otazka=<text>`, pokud je v registru funkce s cestou `medved`; jinak ukáže vysvětlení. Balík 12 má cestu buď takto pojmenovat, nebo upravit `AskBear` v `features/guide/parts.tsx`.
- **Sdílení odkazem** funguje jen pro toho, kdo zná přístupový kód dema (kód se do odkazu nedává).
- **Křivoklát a Zbiroh** jsou jen zmíněny jako „za hranicí okresu“, místa nejsou.

## Změny ve sdílených souborech

- `MapView` (balík 08): přidané nepovinné vlastnosti `tone`, `label` u pinu, `zoom`, `span`, `line`; `state` je nově nepovinný. Chování pro závady se nezměnilo.
- CSP serveru a `vite.config.ts` (cache fotek za běhu): host `upload.wikimedia.org`.
- `guideSurfaceXRay` v `xray/surfaces.ts` přepsán; `PlaceIllustration` v `packages/ui`.
- Kořenový `package.json`: `check:guide`, `import:guide-photos`.

## Co nebylo vyzkoušeno naostro

- Dlaždice OpenStreetMap (server `MAP_TILE_URL` v sandboxu nedosáhne): testy vidí mapu bez podkladu.
- Načítání fotek v prohlížeči z upload.wikimedia.org (v e2e jsou požadavky zablokované a ověřuje se záložní ilustrace). Odkazy na náhledy vznikají podle pravidla Commons (`…/thumb/a/ab/Soubor.jpg/500px-Soubor.jpg`); skutečné stažení náhledu se nepovedlo, upload.wikimedia.org z sandboxu odpovídá 429 (limit), takže že se obrázky načtou, nikdo neviděl.
- Jízdní řády PID: bez importu balíku 04 průvodce ukáže odkaz na vyhledání spojení; zobrazení odjezdů je stejný kód jako u „Dnes v Berouně“.

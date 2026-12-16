# Web města (balík 13)

Plocha `/` (`surfaces/web/WebSurface.tsx` jen skládá `CityWeb`). Čte převzatý obsah a živé záznamy, vlastní kopii nemá.

| Soubor | Co |
|---|---|
| `data.tsx` | `CityDataProvider`, `useCityData()`: převzatý obsah, akce, dotazy, odbory, rychlost odpovědí; jeden index hledání |
| `search.ts` | okamžité hledání v prohlížeči (překlepy, bez diakritiky, koncovky) |
| `tasks.ts` | deset úkolů, které musí jít (používá je e2e) |
| `pages.tsx`, `parts.tsx`, `CityWeb.tsx` | stránky, hledací pole, QR, hlavička a patička |
| `xray.ts` | rentgen plochy |

Cesty: `/`, `/hledat?q=`, `/situace`, `/p/:otisk` (jakákoli převzatá položka), `/urad`, `/aktuality`, `/akce`, `/akce/:otisk`, `/deska`, `/cisla`, `/organizace`, `/povinne`.

Testy: `search.test.ts` (Vitest), `apps/web/e2e/cityweb.spec.ts` (synthetic obsah z `e2e/city-content.ts`, podepsaný klíčem konektoru z `E2E_CONNECTOR_SEED`).

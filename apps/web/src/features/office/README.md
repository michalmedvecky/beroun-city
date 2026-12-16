# Úřad (balík 07)

Obrazovky na `/app/urad`, serverová část na `/api/office`. Zprávy případů používají [soukromé zprávy](../messages/README.md).

| Cesta | Co |
|---|---|
| `zeptej-se` | veřejný dotaz (výchozí volba), odbor napovídá tabulka témat `topics.ts`, žádná AI |
| `dotazy`, `dotaz/:hash` | seznam, hledání bez diakritiky, stav; odpověď za odbor |
| `pripady`, `pripad/novy`, `pripad/:id` | soukromý případ, převzetí, předání kolegovi, uzavření |
| `pracoviste` | fronta člena odboru |
| `tym` | správce odebere a přidá člena (výměna úředníka) |
| `rychlost` | veřejný přehled po odborech (`GET /api/office/speed`) |
| `termin` | rezervace, stav žádosti a připomínka, jen naoko |

- Případ: první záznam `case` (občan, adresovaný instituci) je jeho číslo. Změna stavu, převzetí a předání jsou další záznamy `case` s `case: <otisk prvního>` a platí poslední. Zprávy jsou `messageEnvelope` s `conversation: case:<otisk>`. Úředník píše s `actingFor` (číslo odboru), občan vidí „jméno, odbor“.
- Uzavřený případ má záznam s expirací 30 dní od uzavření (výchozí z typu). Klient ho schová, až ten záznam vyprší.
- Čtení neveřejných záznamů hlídá server podle členství „teď“: odebraný člen nové zprávy neuvidí, nový člen uvidí všechny rozdělané případy.
- `GET /api/office/departments` vrátí úřady a odbory instance; když žádný není, demo založí „Odbor dopravy“ (stejný název jako postava Úřednice).
- `POST /api/office/demo-admin`: v demu si kdokoli od návštěvníka vezme roli správce odboru, aby šlo předvést výměnu úředníka. V ostrém provozu správce jmenuje město.

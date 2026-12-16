# Server MCP: veřejná data dema pro jiné asistenty

Demo nabízí veřejná data města i jiným AI asistentům (Claude, ChatGPT, vlastní agent) přes protokol MCP. Server jen čte, nic nezapisuje. Postavený je na oficiální sadě `@modelcontextprotocol/server` (přenos Streamable HTTP).

**Adresa:** `https://<adresa-dema>/api/mcp` (při vývoji `http://localhost:8787/api/mcp`).

**Přístup:** demo je uzavřené, takže i MCP chce přístupový kód dema. Pošli ho v hlavičce:

```
Authorization: Bearer <přístupový kód dema>
```

Kód v hlavičce platí jen pro `/api/mcp`, ne pro zbytek dema. Bez kódu server odpoví 401.

## Nástroje

| Nástroj | Co vrátí |
|---|---|
| `search_city_content` | hledání (česky) v převzatém obsahu webu, veřejných dotazech s odpovědí radnice, akcích, místech a jízdních řádech |
| `list_events` | veřejné akce v kalendáři od zvoleného dne na pár dní dopředu (výchozí 14), volitelně podle slova v názvu |
| `find_places` | místa (památky, hřiště, stezky, nabíječky) podle slova nebo obce |
| `departures` | odjezdy z jízdních řádů PID, když jsou importované (balík 04); jinak to řekne |
| `public_questions` | veřejné dotazy na radnici a odpovědi |

Všechny nástroje mají `readOnlyHint`. U každého údaje je zdroj a odkaz. Každý nástroj bere nepovinnou instanci `beroun` (výchozí) nebo `kralovy-dvur`.

## Jak to připojit

**Claude Code** (nebo jiný klient, který umí HTTP MCP):

```
claude mcp add --transport http beroun-demo https://<adresa-dema>/api/mcp --header "Authorization: Bearer <kód>"
```

**Vyzkoušet ručně** inspektorem MCP: `npx @modelcontextprotocol/inspector`, přenos „Streamable HTTP“, adresa výše, hlavička `Authorization`.

**Z kódu** (TypeScript, `@modelcontextprotocol/client`): viz test [mcp.test.ts](mcp.test.ts), kde se klient připojí přes `StreamableHTTPClientTransport` s hlavičkou `Authorization`.

## Co je naoko

- Data jsou z dema: převzatý obsah webu města (jen když proběhl import), smyšlení obyvatelé a jejich dotazy, otevřená data. Nic oficiálního.
- Přístupový kód je jeden pro celé demo. V ostrém provozu by veřejná data byla otevřená bez kódu a s limitem dotazů.
- Postup připojení v Claude Code a inspektorem jsme proti běžícímu demu nezkoušeli, otestovaný je jen klient z oficiální sady v testu.

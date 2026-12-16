# Soukromé zprávy (balík 07)

Konverzace dvou lidí a skupin. Obrazovky jsou na `/app/zpravy`, serverová část na `/api/messages`. Úřad (veřejné dotazy, případy, pracoviště úředníka) je vedle ve složce [`../office`](../office).

**Zprávy v demu nejsou šifrované.** Server je vidí a ukládá čitelně. Rozhraní i rentgen to říkají. Proč, viz [poznámky balíku 07](../../../../../zadani/poznamky/07-zpravy-a-urad.md).

## Rozhraní pro ostatní balíky

Dvě věci: otevřít konverzaci navázanou na věc a vložit do ní kartu (nabídka, QR platba, přesné místo).

```tsx
import { useNavigate } from 'react-router';
import { useMessaging } from '../messages/useMessaging';

const { open, sendCard, openWithCard } = useMessaging();
const navigate = useNavigate();

// 1) Otevřít konverzaci s prodávajícím, navázanou na nabídku. Nic se neodešle.
const chat = await open({
  with: [offer.author],
  about: { kind: 'offer', ref: offer.hash, title: 'Vrtačka', href: `/app/trh/${offer.hash}` },
});
navigate(chat.path);

// 2) Vložit kartu do konverzace.
await sendCard(chat, { kind: 'payment', title: 'Platba za vrtačku', amount: '120 Kč', qr: spdText });
await sendCard(chat, { kind: 'place', title: 'Sraz u lávky', lat: 49.96, lon: 14.07 });

// 3) Obojí najednou: otevřít a hned poslat kartu jako první zprávu.
const opened = await openWithCard({ with: [seller], about, card: { kind: 'offer', title: 'Vrtačka', href: '/app/trh/…' } });
navigate(opened.path);
```

- `open({ with, about?, groupTitle? })` vrátí `{ id, others, path, … }`. Jeden člověk v `with` znamená konverzaci dvou, víc lidí skupinu. Číslo konverzace dvou je odvozené z obou identit a z `about.ref`, takže **dva lidé mají o téže věci vždy tutéž konverzaci** a o jiné věci jinou.
- `about` je „k věci“: ukazuje se nad zprávami (`href` smí vést jen do `/app/…`). Odešle se s první zprávou.
- Karta: `MessageCard` (`kind`, `title`, `text?`, `href?`, `amount?`, `qr?`, `lat?`, `lon?`). Přesná poloha leží jen v soukromé zprávě, nikdy ve veřejném záznamu. Karta platby si QR nekreslí a nic neodesílá, nese jen text pro QR.
- Odkaz bez kódu: `/app/zpravy/k/<identita>` otevře konverzaci s člověkem a přesměruje do ní. Volitelný `?a=<JSON about>` ji naváže na věc. Takhle se píše z profilu kámoše (`Friends.tsx`), z nabídky nebo od spolku (pro spolek: identita správce).
- Psát smí od stupně „návštěvník“. Anonymní identitě obrazovka psaní zakáže a server ho odmítne.
- Zprávy dostanou `expiresAt` podle serveru (`GET /api/messages/config`, `MESSAGES_EXPIRY_SECONDS`).

Typy: `payload.ts` (`MessageAbout`, `MessageCard`, `MessagePayload`), `useMessaging.ts` (`ConversationRef`, `OpenArgs`).

## Co je ve zprávě

Záznam `city.beroun.message.envelope` (viditelnost `private`, kódování `plain`) nese v `payload` malý JSON `{ v: 1, t: 'text' | 'card' | 'system', … }`. Text, který tenhle tvar nemá (smyšlené zprávy ze seedu), se ukáže jako prostý text. `conversation` je klíč dotazu: schéma má `subjectField: 'conversation'` a čtení jedné konverzace jde přes `?subject=`.

- `d-<otisk>` konverzace dvou, `g-<náhodné>` skupina, `case:<otisk případu>` zprávy případu (seedované případy mají starší jména `case-…`, `office/cases.ts:belongsToCase` je pozná).
- Server (`apps/server/src/features/messages`): zpráva musí mít adresáta a do existující konverzace smí psát jen ten, kdo ji vidí.

## Medvěd

V konverzaci je tlačítko „Pozvat Medvěda“. Vytvoří systémovou zprávu `{ t: 'system', kind: 'medved-invited' }` a od té chvíle jdou další zprávy i na identitu agenta `assistant` (`did:demo:agent:assistant`) v `audience`. Balík 12 pozná pozvané konverzace podle té systémové zprávy a odpovídá záznamem `messageEnvelope` podepsaným agentem `assistant`, s `audience` všech účastníků. Do té doby Medvěd jen „sedí“ a rozhraní to říká.

## Testy

`payload.test.ts` (jednotkově), `apps/server/src/features/office/office.test.ts` (soukromí, mizení po 30 dnech s posunutými hodinami, výměna člena), Playwright `apps/web/e2e/messages-office.spec.ts`.

/**
 * Closedness check from outside: without the access code nothing but the entry page
 * may be reachable. Run it against the real address after every deployment.
 *
 *   pnpm check:closed --url https://demo.example.org [--code <access code>] [--brute]
 *
 * - Without a code it checks that the shell is all there is, that every API address
 *   the client mentions answers 401 (all methods, also the MCP server), that indexing is
 *   forbidden and that files of the server are not served.
 * - With --code it also checks that the same addresses open with the code (so the check
 *   is not vacuous) and that the code is not in the shell.
 * - With --brute it also sends many wrong codes and expects the server to block them.
 *   That blocks YOUR address for ten minutes, so it is off by default.
 */
import { parseArgs } from './args.js';

const args = parseArgs(process.argv.slice(2));
const base = (args.get('url') ?? process.env.CHECK_URL ?? 'http://localhost:8787').replace(
  /\/$/,
  '',
);
const code = args.get('code') ?? process.env.DEMO_ACCESS_CODE ?? '';
const withCode = args.has('code') || args.has('with-code');

interface Result {
  ok: boolean;
  what: string;
  detail?: string;
}
const results: Result[] = [];
const check = (ok: boolean, what: string, detail?: string) => results.push({ ok, what, detail });

async function get(path: string, init: RequestInit = {}) {
  const res = await fetch(`${base}${path}`, { redirect: 'manual', ...init });
  const text = await res.text();
  return { res, text, status: res.status };
}

// 1. The entry page and indexing.
const root = await get('/');
check(
  root.status === 200 && /text\/html/.test(root.res.headers.get('content-type') ?? ''),
  'vstupní stránka se otevře',
  `${root.status}`,
);
check(
  /noindex/.test(root.res.headers.get('x-robots-tag') ?? ''),
  'hlavička X-Robots-Tag zakazuje indexování',
  root.res.headers.get('x-robots-tag') ?? 'chybí',
);
const robots = await get('/robots.txt');
check(/Disallow:\s*\/\s*$/m.test(robots.text), 'robots.txt zakazuje všechno', robots.text.trim());
if (base.startsWith('https://')) {
  check(
    /max-age=\d+/.test(root.res.headers.get('strict-transport-security') ?? ''),
    'HSTS je zapnuté',
    root.res.headers.get('strict-transport-security') ?? 'chybí',
  );
  const plain = await fetch(base.replace('https://', 'http://') + '/', {
    redirect: 'manual',
  }).catch(() => null);
  check(
    plain === null ||
      (plain.status >= 300 &&
        plain.status < 400 &&
        (plain.headers.get('location') ?? '').startsWith('https://')),
    'prostý http se přesměruje na https (nebo neodpovídá)',
    plain ? `${plain.status}` : 'neodpovídá',
  );
}
for (const header of [
  'content-security-policy',
  'x-content-type-options',
  'referrer-policy',
  'permissions-policy',
]) {
  check(!!root.res.headers.get(header), `hlavička ${header}`);
}

// 2. Every API address that the client code mentions, with every method.
const assets = new Set<string>();
for (const match of root.text.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g))
  assets.add(match[1] as string);
let bundle = root.text;
for (const asset of assets)
  bundle += '\n' + (await get(asset.startsWith('/') ? asset : `/${asset}`)).text;
const found = new Set<string>();
for (const match of bundle.matchAll(/["'`](\/api\/[A-Za-z0-9_\-/.]*)/g)) {
  found.add((match[1] as string).replace(/\/$/, ''));
}
const fixed = [
  '/api/records',
  '/api/records/stream',
  `/api/records/${'a'.repeat(64)}`,
  `/api/files/${'a'.repeat(64)}`,
  '/api/files',
  '/api/mcp',
  '/api/demo/seed',
  '/api/opendata/addresses',
  '/api/ops/status',
  '/api/assistant/status',
  '/api/instances',
  '/api/identity/seen',
  '/api/nonexistent',
];
for (const path of fixed) found.add(path);
const open = new Set(['/api/health', '/api/access']);
let probed = 0;
const leaks: string[] = [];
for (const path of [...found].sort()) {
  if (open.has(path)) continue;
  for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
    const body = method === 'GET' ? undefined : '{}';
    const { status } = await get(path, {
      method,
      headers: { 'content-type': 'application/json' },
      body,
    });
    probed += 1;
    if (status !== 401) leaks.push(`${method} ${path} -> ${status}`);
  }
}
check(
  !leaks.length,
  `${probed} požadavků na ${found.size} adres rozhraní bez kódu: všechny 401`,
  leaks.slice(0, 5).join('; '),
);

// 3. Wrong credentials are as good as none.
const badCookie = await get('/api/records', { headers: { cookie: 'demo_access=nonsense' } });
check(badCookie.status === 401, 'vymyšlená cookie nepustí dovnitř', `${badCookie.status}`);
const badBearer = await get('/api/mcp', {
  method: 'POST',
  headers: {
    authorization: 'Bearer nonsense',
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
  },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
});
check(badBearer.status === 401, 'server MCP bez správného kódu odmítne', `${badBearer.status}`);
const badBearerElsewhere = await get('/api/records', {
  headers: { authorization: 'Bearer nonsense' },
});
check(
  badBearerElsewhere.status === 401,
  'Bearer mimo MCP nic neotevře',
  `${badBearerElsewhere.status}`,
);
const wrongCode = await get('/api/access', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ code: 'tohle-urcite-neni-kod' }),
});
check(
  wrongCode.status === 401 && !wrongCode.res.headers.get('set-cookie'),
  'špatný kód nedá cookie',
  `${wrongCode.status}`,
);

// 4. Files of the server and the repository are not served.
const secrets =
  /SQLite format|DEMO_ACCESS_CODE|OPENAI_API_KEY|root:x:0|\[core\]|BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY/;
const filePaths = [
  '/.env',
  '/.git/config',
  '/data/records.sqlite',
  '/data/keys.json',
  '/records.sqlite',
  '/package.json',
  '/apps/server/dist/main.js',
  '/..%2F..%2Fetc%2Fpasswd',
  '/%2e%2e/%2e%2e/etc/passwd',
  '/assets/../../.env',
  '/backups/',
  '/keys.json',
];
const fileLeaks: string[] = [];
for (const path of filePaths) {
  const { text, res } = await get(path);
  const type = res.headers.get('content-type') ?? '';
  const isShell = /text\/html/.test(type) && text === root.text;
  if (secrets.test(text) || (res.status === 200 && !isShell))
    fileLeaks.push(`${path} -> ${res.status} ${type}`);
}
check(
  !fileLeaks.length,
  `${filePaths.length} cest k souborům serveru: nic nevydá, jen vstupní stránku`,
  fileLeaks.join('; '),
);

// 5. No secret in the shell.
check(
  !/sk-[A-Za-z0-9_-]{20,}|PRIVATE KEY|OPENAI_API_KEY|VAPID_PRIVATE/.test(bundle),
  've vstupní stránce a skriptech nejsou tajné hodnoty',
);
const maps = [...assets].filter((a) => a.endsWith('.js')).slice(0, 3);
for (const asset of maps) {
  const map = await get(`${asset}.map`);
  check(
    map.status !== 200 || !/sourcesContent/.test(map.text),
    `zdrojové mapy se nevydávají (${asset})`,
  );
}

// 6. With the code it opens (so the check above did not pass for nothing).
if (withCode) {
  check(!bundle.includes(code), 'přístupový kód není ve vstupní stránce ani ve skriptech');
  const login = await get('/api/access', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const cookie = (login.res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
  check(login.status === 200 && !!cookie, 'správný kód dá cookie', `${login.status}`);
  const flags = login.res.headers.get('set-cookie') ?? '';
  check(
    /HttpOnly/i.test(flags) && /SameSite=Lax/i.test(flags),
    'cookie je HttpOnly a SameSite=Lax',
  );
  if (base.startsWith('https://')) check(/;\s*Secure/i.test(flags), 'cookie je Secure');
  const inside = await get('/api/records?limit=1', { headers: { cookie } });
  check(inside.status === 200, 's kódem se rozhraní otevře', `${inside.status}`);
  const mcp = await get('/api/mcp', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${code}`,
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'closed-check', version: '0' },
      },
    }),
  });
  check(mcp.status === 200, 'server MCP s kódem odpoví', `${mcp.status}`);
  const html = await get('/api/files/' + 'a'.repeat(64), { headers: { cookie } });
  check(html.status === 404, 'neexistující soubor s kódem je 404, ne chyba', `${html.status}`);
}

// 7. Guessing the code is slowed down.
if (args.has('brute')) {
  let blocked = false;
  for (let i = 0; i < 40 && !blocked; i++) {
    const res = await get('/api/access', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: `zly-kod-${i}` }),
    });
    blocked = res.status === 429;
  }
  check(blocked, 'po desítkách špatných kódů server pokusy zablokuje (429)');
}

for (const r of results)
  console.log(`${r.ok ? 'OK    ' : 'CHYBA '} ${r.what}${r.detail && !r.ok ? `: ${r.detail}` : ''}`);
const failed = results.filter((r) => !r.ok).length;
console.log(
  failed
    ? `\nSELHALO: ${failed} z ${results.length} kontrol`
    : `\nPROŠLO: ${results.length} kontrol`,
);
process.exit(failed ? 1 : 0);

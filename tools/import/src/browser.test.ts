import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { launchChromium } from './city.js';
import { extractPage } from './sources/pages.js';

const executable =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
  (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : '');

// Real browser against a small local page. Skipped where no Chromium is installed (e.g. CI before Playwright installs it).
describe.skipIf(!executable)('prohlížeč', () => {
  it('otevře stránku jako návštěvník, načte i obsah vložený skriptem a nenačítá obrázky a cizí servery', async () => {
    const requested: string[] = [];
    const server = createServer((req, res) => {
      requested.push(req.url ?? '');
      if (req.url === '/') {
        res.setHeader('content-type', 'text/html; charset=utf-8');
        res.end(
          '<html><head><title>Ukázka</title></head><body><main><h1>Ukázková stránka</h1><p id="p">Čeká na skript.</p></main><img src="/obrazek.png"><script src="/a.js"></script><script src="http://cizi.invalid/x.js"></script></body></html>',
        );
      } else if (req.url === '/a.js') {
        res.setHeader('content-type', 'text/javascript');
        res.end(
          "document.getElementById('p').textContent = 'Text vložený skriptem, dost dlouhý na to, aby ho stránka brala jako obsah.';",
        );
      } else {
        res.statusCode = 404;
        res.end();
      }
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;
    const opener = await launchChromium(
      { PLAYWRIGHT_CHROMIUM_EXECUTABLE: executable },
      '127.0.0.1',
    );
    try {
      const page = await opener.open(`http://127.0.0.1:${port}/`);
      const extracted = extractPage(page.html, {
        url: page.finalUrl,
        sourceName: 'Ukázka',
        fetchedAt: '2026-12-16T10:00:00.000Z',
      });
      expect(extracted?.item.title).toBe('Ukázková stránka');
      expect(extracted?.item.text).toContain('Text vložený skriptem');
      expect(requested).toContain('/a.js');
      expect(requested).not.toContain('/obrazek.png');
    } finally {
      await opener.close();
      server.close();
    }
  }, 60_000);
});

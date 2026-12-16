/**
 * Polite access to the town website: robots.txt first, one request at a time,
 * at least three seconds between requests, a browser that opens pages like a visitor.
 */
import { existsSync } from 'node:fs';
import { XMLParser } from 'fast-xml-parser';
import type { PoliteHttp } from './http.js';
import { parseRobots, type RobotsRules } from './robots.js';
import type { Throttle } from './throttle.js';

export const CITY_ORIGIN = 'https://www.mesto-beroun.cz';
/** Pause between requests, from docs/pruzkum/verejna-data.md (robots.txt: Crawl-delay 3). */
export const CITY_MIN_GAP_MS = 3000;

/** Opens a page in a browser and returns the rendered HTML. */
export interface PageOpener {
  open(url: string): Promise<{ html: string; finalUrl: string }>;
  close(): Promise<void>;
}

export class RobotsError extends Error {}

export class CityClient {
  readonly throttle: Throttle;
  private robots: RobotsRules | null = null;
  /** Log of what was asked for, in order. */
  readonly log: { url: string; via: 'http' | 'browser'; at: number }[] = [];

  constructor(
    readonly http: PoliteHttp,
    private readonly opener: PageOpener | null,
    private readonly origin = CITY_ORIGIN,
    private readonly now: () => number = Date.now,
  ) {
    this.throttle = http.throttle;
  }

  /** Reads robots.txt once. When it cannot be read, nothing from the site is taken (fail closed). */
  async loadRobots(): Promise<RobotsRules> {
    if (this.robots) return this.robots;
    let text: string;
    try {
      text = await this.http.text(`${this.origin}/robots.txt`);
      this.log.push({ url: `${this.origin}/robots.txt`, via: 'http', at: this.now() });
    } catch (error) {
      throw new RobotsError(
        `Nejde přečíst robots.txt, web města proto nebudu číst: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    this.robots = parseRobots(text);
    if (this.robots.crawlDelay) this.throttle.raiseGap(this.robots.crawlDelay * 1000);
    return this.robots;
  }

  async allowed(url: string): Promise<boolean> {
    const robots = await this.loadRobots();
    const parsed = new URL(url);
    return robots.allows(parsed.pathname + parsed.search);
  }

  /** Plain request, for feeds and the sitemap (they are meant for machines). */
  async text(url: string): Promise<string> {
    if (!(await this.allowed(url))) throw new RobotsError(`robots.txt zakazuje ${url}`);
    this.log.push({ url, via: 'http', at: this.now() });
    return this.http.text(url);
  }

  /** A page in the browser. Refuses what robots.txt forbids. */
  async page(url: string): Promise<{ html: string; finalUrl: string } | null> {
    if (!this.opener) throw new Error('Prohlížeč není k dispozici.');
    if (!(await this.allowed(url))) return null;
    return this.throttle.run(async () => {
      this.log.push({ url, via: 'browser', at: this.now() });
      return (this.opener as PageOpener).open(url);
    });
  }

  /** Addresses from the sitemap that robots.txt allows. */
  async sitemapUrls(): Promise<string[]> {
    const robots = await this.loadRobots();
    const sitemapUrl = robots.sitemaps[0] ?? `${this.origin}/sitemap.xml`;
    const xml = await this.text(sitemapUrl);
    const doc = new XMLParser().parse(xml) as {
      urlset?: { url?: { loc: string } | { loc: string }[] };
    };
    const urls = ([] as { loc: string }[]).concat(doc.urlset?.url ?? []).map((u) => u.loc);
    return urls.filter((u) => u.startsWith(this.origin) && robots.allows(new URL(u).pathname));
  }

  async close(): Promise<void> {
    await this.opener?.close();
  }
}

/** The browser installed on the machine (Playwright's Chromium), configurable by environment. */
export async function launchChromium(
  env: NodeJS.ProcessEnv = process.env,
  ownHost = new URL(CITY_ORIGIN).hostname,
): Promise<PageOpener> {
  const { chromium } = await import('playwright-core');
  const executablePath =
    env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
    (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });
  const context = await browser.newContext({
    locale: 'cs-CZ',
    viewport: { width: 1280, height: 900 },
  });
  // Pictures, fonts and media are not needed and only add requests to the site.
  // Third parties (analytics, maps, embeds) are not needed either: only the town's own server is asked.
  await context.route('**/*', (route) => {
    const request = route.request();
    const blockedType = ['image', 'media', 'font'].includes(request.resourceType());
    const foreign = new URL(request.url()).hostname !== ownHost;
    return blockedType || foreign ? route.abort() : route.continue();
  });
  const page = await context.newPage();
  return {
    async open(url) {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 });
      await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
      return { html: await page.content(), finalUrl: page.url() };
    },
    close: () => browser.close(),
  };
}

/**
 * Other public pages of the town website (offices and contacts, life situations,
 * forms, organisations, tourist information), read in a browser like a visitor.
 */
import * as cheerio from 'cheerio';
import { redactNames } from '../names.js';
import type { ImportedItem, ImportedKind } from '../types.js';

export interface ExtractOptions {
  url: string;
  sourceName: string;
  fetchedAt: string;
  /** Guessed from the address when not given. */
  kind?: ImportedKind;
}

/** Kind by the address. The mapping is an assumption about the site and is easy to extend. */
export function kindForUrl(url: string): ImportedKind {
  const path = new URL(url).pathname.toLowerCase();
  if (/zivotni-situac|potrebuji|situace/.test(path)) return 'lifeSituation';
  if (/formular|ke-stazeni|tiskopis/.test(path)) return 'form';
  if (/kontakt|odbor|urad|pracovist/.test(path)) return 'contact';
  return 'page';
}

const STRIP =
  'script,style,noscript,nav,header,footer,aside,form,iframe,svg,[aria-hidden=true],.cookie,[class*=cookie]';

export interface ExtractedPage {
  item: ImportedItem;
  redacted: number;
}

/** Title and readable text of a rendered page. Names of people are blanked out. */
export function extractPage(html: string, options: ExtractOptions): ExtractedPage | null {
  const $ = cheerio.load(html);
  $(STRIP).remove();
  const main = ['main', 'article', '#content', '.content', 'body']
    .map((s) => $(s).first())
    .find((el) => el.length && el.text().trim().length > 40);
  if (!main) return null;
  const title = ($('h1').first().text() || $('title').first().text()).replace(/\s+/g, ' ').trim();
  if (!title) return null;
  // Keep paragraph breaks: one line per block element.
  main.find('p,li,h1,h2,h3,h4,h5,tr,br,div').each((_, el) => {
    $(el).append('\n');
  });
  const rawText = main
    .text()
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
  const kind = options.kind ?? kindForUrl(options.url);
  // People's names do not belong into the demo: pages with contacts are the likely place for them.
  const { text, redacted } = redactNames(rawText);
  const { text: safeTitle } = redactNames(title);
  return {
    redacted,
    item: {
      kind,
      title: safeTitle.slice(0, 300),
      url: options.url,
      summary: text.replace(/\s+/g, ' ').slice(0, 300),
      text: text.slice(0, 50_000),
      source: { name: options.sourceName, url: options.url, fetchedAt: options.fetchedAt },
    },
  };
}

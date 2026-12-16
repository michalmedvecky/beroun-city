/**
 * Lists of documents: resolutions of the council and the notice board.
 * Only the title of the document, its date and the link are taken. No text of the
 * document, no names. Titles that look like they hold a person's name are replaced.
 */
import * as cheerio from 'cheerio';
import { parseCzechDate } from '../dates.js';
import { safeDocumentTitle } from '../names.js';
import type { ImportedItem } from '../types.js';

export interface DocumentListOptions {
  kind: 'resolution' | 'board';
  baseUrl: string;
  sourceName: string;
  fetchedAt: string;
  fallbackTitle: string;
}

export interface DocumentList {
  items: ImportedItem[];
  nextUrl: string | null;
  /** Titles replaced because they seemed to hold a name. */
  redacted: number;
}

export function parseDocumentList(html: string, options: DocumentListOptions): DocumentList {
  const $ = cheerio.load(html);
  const items: ImportedItem[] = [];
  let redacted = 0;
  const seen = new Set<string>();
  $('a[href]').each((_, el) => {
    const href = $(el).attr('href') ?? '';
    if (!/\.pdf(\?|#|$)/i.test(href) && !/\/(uredni-deska|usneseni)\/[^/]+\/?$/i.test(href)) return;
    let url: string;
    try {
      url = new URL(href, options.baseUrl).toString();
    } catch {
      return;
    }
    if (seen.has(url)) return;
    seen.add(url);
    const raw = $(el).text().replace(/\s+/g, ' ').trim() || ($(el).attr('title') ?? '');
    const row = $(el).closest('tr,li,article,div');
    const date = parseCzechDate(row.text());
    const { title, redacted: wasRedacted } = safeDocumentTitle(raw, options.fallbackTitle);
    if (wasRedacted) redacted++;
    items.push({
      kind: options.kind,
      title,
      url,
      publishedAt: date ?? undefined,
      source: { name: options.sourceName, url, fetchedAt: options.fetchedAt },
    });
  });
  const next =
    $('a[rel=next]').attr('href') ??
    $('a')
      .filter((_, el) => /^(další|následující|›|»)/i.test($(el).text().trim()))
      .first()
      .attr('href');
  let nextUrl: string | null = null;
  if (next) {
    try {
      nextUrl = new URL(next, options.baseUrl).toString();
    } catch {
      nextUrl = null;
    }
  }
  return { items, nextUrl, redacted };
}

/* eslint-disable @typescript-eslint/no-explicit-any -- parsed external data of unknown shape */
/**
 * News from the RSS feed of the town website (title, perex, date, link).
 * Format: RSS 2.0 (`/api/rss/`), as documented in docs/pruzkum/verejna-data.md.
 */
import { XMLParser } from 'fast-xml-parser';
import type { ImportedItem } from '../types.js';

const parser = new XMLParser({ ignoreAttributes: false, trimValues: true, parseTagValue: false });

function toArray<T>(value: T | T[] | undefined): T[] {
  return value === undefined ? [] : Array.isArray(value) ? value : [value];
}

function plain(value: unknown): string {
  const text =
    typeof value === 'string'
      ? value
      : typeof value === 'object' && value !== null && '#text' in value
        ? String((value as Record<string, unknown>)['#text'])
        : '';
  return text
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export interface FeedOptions {
  sourceName: string;
  fetchedAt: string;
  license?: string;
  limit?: number;
}

/** Parses RSS 2.0 or Atom. Perex only, no full text. */
export function parseFeed(xml: string, options: FeedOptions): ImportedItem[] {
  const doc = parser.parse(xml) as Record<string, any>;
  const items: ImportedItem[] = [];
  const rssItems = toArray<any>(doc.rss?.channel?.item);
  for (const item of rssItems) {
    const url = plain(item.link);
    const title = plain(item.title);
    if (!url || !title) continue;
    const date = plain(item.pubDate);
    items.push({
      kind: 'news',
      title,
      url,
      summary: plain(item.description).slice(0, 1000) || undefined,
      publishedAt:
        date && !Number.isNaN(Date.parse(date)) ? new Date(date).toISOString() : undefined,
      source: {
        name: options.sourceName,
        url,
        fetchedAt: options.fetchedAt,
        license: options.license,
      },
    });
  }
  for (const entry of toArray<any>(doc.feed?.entry)) {
    const link = toArray<any>(entry.link).find((l) => !l['@_rel'] || l['@_rel'] === 'alternate');
    const url = link?.['@_href'] ? String(link['@_href']) : '';
    const title = plain(entry.title);
    if (!url || !title) continue;
    const date = plain(entry.updated ?? entry.published);
    items.push({
      kind: 'news',
      title,
      url,
      summary: plain(entry.summary ?? entry.content).slice(0, 1000) || undefined,
      publishedAt:
        date && !Number.isNaN(Date.parse(date)) ? new Date(date).toISOString() : undefined,
      source: {
        name: options.sourceName,
        url,
        fetchedAt: options.fetchedAt,
        license: options.license,
      },
    });
  }
  return options.limit ? items.slice(0, options.limit) : items;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- parsed external data of unknown shape */
/**
 * Calendar of events of the town website.
 *
 * The research says the calendar is readable only as HTML (docs/pruzkum/verejna-data.md),
 * and the real markup has not been seen. The parser therefore reads what pages usually
 * have: schema.org JSON-LD `Event`, otherwise `<time datetime>` elements inside cards.
 * The first run against the live page must be checked by a person (tools/import/README.md).
 */
import * as cheerio from 'cheerio';
import { parseAnyDate } from '../dates.js';
import type { EventItem } from '../types.js';

export interface CalendarOptions {
  baseUrl: string;
  sourceName: string;
  fetchedAt: string;
}

function absolute(href: string | undefined, base: string): string | null {
  if (!href) return null;
  try {
    return new URL(href, base).toString();
  } catch {
    return null;
  }
}

function clean(text: string | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

function fromJsonLd(html: string, options: CalendarOptions): EventItem[] {
  const $ = cheerio.load(html);
  const out: EventItem[] = [];
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (typeof node !== 'object' || node === null) return;
    const record = node as Record<string, any>;
    if (record['@graph']) visit(record['@graph']);
    const types = ([] as string[]).concat(record['@type'] ?? []);
    if (types.includes('Event')) {
      const start = typeof record.startDate === 'string' ? parseAnyDate(record.startDate) : null;
      const title = clean(String(record.name ?? ''));
      const url = absolute(record.url, options.baseUrl) ?? options.baseUrl;
      if (start && title) {
        const end = typeof record.endDate === 'string' ? parseAnyDate(record.endDate) : null;
        const place =
          typeof record.location === 'object' && record.location
            ? clean(String((record.location as Record<string, unknown>).name ?? ''))
            : '';
        out.push({
          title,
          text: record.description ? clean(String(record.description)).slice(0, 5000) : undefined,
          startsAt: start,
          endsAt: end && Date.parse(end) > Date.parse(start) ? end : undefined,
          placeName: place || undefined,
          url,
          source: { name: options.sourceName, url, fetchedAt: options.fetchedAt },
        });
      }
    }
  };
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      visit(JSON.parse($(el).text()));
    } catch {
      /* not JSON, ignore */
    }
  });
  return out;
}

function fromTimeElements(html: string, options: CalendarOptions): EventItem[] {
  const $ = cheerio.load(html);
  const out: EventItem[] = [];
  const seen = new Set<unknown>();
  $('time[datetime]').each((_, el) => {
    // The card is the nearest ancestor that has a link.
    let card = $(el).parent();
    for (let i = 0; i < 5 && !card.find('a[href]').length; i++) card = card.parent();
    const node = card.get(0);
    if (!node || seen.has(node)) return;
    seen.add(node);
    const times = card
      .find('time[datetime]')
      .toArray()
      .map((t) => parseAnyDate($(t).attr('datetime') ?? ''));
    const start = times[0];
    if (!start) return;
    const end = times[1];
    const link = card.find('a[href]').first();
    const url = absolute(link.attr('href'), options.baseUrl);
    const title =
      clean(card.find('h1,h2,h3,h4,.title,[class*=nazev]').first().text()) || clean(link.text());
    if (!url || !title) return;
    const place = clean(
      card.find('[class*=place],[class*=location],[class*=misto]').first().text(),
    );
    out.push({
      title,
      startsAt: start,
      endsAt: end && Date.parse(end) > Date.parse(start) ? end : undefined,
      placeName: place || undefined,
      url,
      source: { name: options.sourceName, url, fetchedAt: options.fetchedAt },
    });
  });
  return out;
}

export function parseCityCalendar(html: string, options: CalendarOptions): EventItem[] {
  const structured = fromJsonLd(html, options);
  return structured.length ? structured : fromTimeElements(html, options);
}

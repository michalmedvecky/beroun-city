/* eslint-disable @typescript-eslint/no-explicit-any -- parsed external data of unknown shape */
/**
 * Contracts and public procurement of the town from Hlídač státu (hlidacstatu.cz).
 *
 * Licence CC BY 4.0, and the holder of an API key is bound to show the source at
 * EVERY item, with the link (docs/pruzkum/verejna-data.md, 8). So an item without
 * its own link is dropped, without exception. The key goes in HLIDAC_API_KEY.
 *
 * NOT VERIFIED: the research did not read the API documentation. The address and
 * the fields below are assumptions, read defensively. A person must check them on
 * the first run, with a key.
 */
import type { PoliteHttp } from '../http.js';
import type { ImportedItem } from '../types.js';

export const HLIDAC_API = 'https://api.hlidacstatu.cz/api/v2';
/** ICO of the town of Beroun (docs/pruzkum/verejna-data.md, 8). */
export const BEROUN_ICO = '00233129';
export const HLIDAC_LICENSE = 'CC BY 4.0, Zdroj: Hlídač státu';

export function contractsUrl(ico = BEROUN_ICO, page = 1, base = HLIDAC_API): string {
  return `${base}/smlouvy/hledat?dotaz=${encodeURIComponent(`icoPlatce:${ico}`)}&strana=${page}&razeni=0`;
}

const czk = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 });

/** Contracts to items. A natural person as the other party is never taken (personal data). */
export function contractsToItems(
  payload: unknown,
  fetchedAt: string,
): { items: ImportedItem[]; dropped: number } {
  const results = ((payload as { results?: unknown[] } | null)?.results ?? []) as Record<
    string,
    any
  >[];
  const items: ImportedItem[] = [];
  let dropped = 0;
  for (const r of results) {
    const link =
      typeof r.odkaz === 'string'
        ? r.odkaz
        : typeof r.Id === 'string' || typeof r.id === 'string'
          ? `https://www.hlidacstatu.cz/Detail/${r.Id ?? r.id}`
          : '';
    const title = String(r.predmet ?? r.Predmet ?? '').trim() || String(r.nazev ?? '').trim();
    const parties = (r.smluvniStrany ?? r.prijemce ?? []) as Record<string, any>[];
    const counterparties = parties.filter((p) => String(p.ico ?? p.Ico ?? '') !== BEROUN_ICO);
    const onlyCompanies =
      counterparties.length > 0 &&
      counterparties.every((p) => String(p.ico ?? p.Ico ?? '').trim() !== '');
    if (!/^https?:\/\//.test(link) || !title || !onlyCompanies) {
      dropped++;
      continue;
    }
    const price =
      typeof r.hodnotaBezDph === 'number'
        ? r.hodnotaBezDph
        : typeof r.CalculatedPriceWithVATinCZK === 'number'
          ? r.CalculatedPriceWithVATinCZK
          : null;
    const date = r.datumUzavreni ?? r.casZverejneni ?? null;
    const names = counterparties
      .map((p) => String(p.nazev ?? p.Nazev ?? '').trim())
      .filter(Boolean);
    items.push({
      kind: 'openData',
      title: title.slice(0, 300),
      url: link,
      summary: [
        price !== null ? `Hodnota bez DPH: ${czk.format(price)} Kč` : '',
        names.length ? `Protistrana: ${names.join(', ')}` : '',
        'Zdroj: Hlídač státu',
      ]
        .filter(Boolean)
        .join('. '),
      publishedAt:
        typeof date === 'string' && !Number.isNaN(Date.parse(date))
          ? new Date(date).toISOString()
          : undefined,
      source: { name: 'Hlídač státu', url: link, fetchedAt, license: HLIDAC_LICENSE },
    });
  }
  return { items, dropped };
}

export async function fetchContracts(
  http: PoliteHttp,
  apiKey: string,
  pages = 3,
): Promise<{ items: ImportedItem[]; dropped: number }> {
  const all: ImportedItem[] = [];
  let dropped = 0;
  const fetchedAt = new Date().toISOString();
  for (let page = 1; page <= pages; page++) {
    const payload = await http.json<unknown>(contractsUrl(BEROUN_ICO, page), {
      authorization: `Token ${apiKey}`,
    });
    const { items, dropped: d } = contractsToItems(payload, fetchedAt);
    dropped += d;
    all.push(...items);
    if (!items.length && !d) break;
  }
  return { items: all, dropped };
}

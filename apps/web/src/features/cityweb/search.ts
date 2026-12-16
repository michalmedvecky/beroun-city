/**
 * Instant search over everything the city web shows. The whole index lives in
 * the browser: it is built once from the records the page has already loaded
 * (a few hundred items), so a query is a few thousand string comparisons and
 * answers in about a millisecond. No server round trip, no extra payload.
 *
 * Tolerance: no diacritics, no case, prefixes, Czech endings (a short stem),
 * and one or two typos (edit distance, transposition counts as one).
 */
import { fold } from './model';

export type SearchKind =
  'page' | 'lifeSituation' | 'form' | 'contact' | 'news' | 'event' | 'question' | 'department';

export const KIND_LABELS: Record<SearchKind, string> = {
  page: 'Stránka',
  lifeSituation: 'Životní situace',
  form: 'Formulář',
  contact: 'Kontakt',
  news: 'Aktualita',
  event: 'Akce',
  question: 'Veřejný dotaz',
  department: 'Odbor',
};

export interface SearchDoc {
  id: string;
  kind: SearchKind;
  title: string;
  /** Short line under the title. */
  snippet: string;
  /** Where the result leads: a path inside the city web or the app. */
  to: string;
  /** Extra words to search in (text of a page). */
  body?: string;
}

export interface SearchHit {
  doc: SearchDoc;
  score: number;
}

const TOKEN = /[a-z0-9]+/g;

export function tokenize(text: string): string[] {
  return fold(text).match(TOKEN) ?? [];
}

/** Edit distance with transposition, giving up above `max`. */
export function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows: number[][] = [];
  for (let i = 0; i <= a.length; i++) {
    rows.push(new Array<number>(b.length + 1).fill(0));
    rows[i]![0] = i;
  }
  for (let j = 0; j <= b.length; j++) rows[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(rows[i - 1]![j]! + 1, rows[i]![j - 1]! + 1, rows[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, rows[i - 2]![j - 2]! + 1);
      }
      rows[i]![j] = best;
    }
  }
  return rows[a.length]![b.length]!;
}

/** How well a query word matches an index word: 0 for no match, higher is better. */
export function wordScore(q: string, w: string): number {
  if (q === w) return 10;
  if (w.startsWith(q)) return q.length >= 2 ? 8 : 0;
  if (q.length >= 5) {
    // Czech endings: "obcanku" ~ "obcansky", "psa" ~ "psu" are caught by a stem.
    const stem = q.slice(0, Math.max(4, q.length - 2));
    if (w.startsWith(stem)) return 6;
  }
  if (q.length >= 4) {
    const max = q.length >= 8 ? 2 : 1;
    if (distance(q, w, max) <= max) return 5;
    // A typo in a word that is only started: compare with the same-length beginning.
    if (w.length > q.length && distance(q, w.slice(0, q.length), 1) <= 1) return 4;
  }
  if (q.length >= 3 && w.length > q.length && w.includes(q)) return 3;
  return 0;
}

interface Indexed {
  doc: SearchDoc;
  title: Set<string>;
  body: Set<string>;
  folded: string;
}

export class SearchIndex {
  private readonly docs: Indexed[] = [];
  private readonly vocabulary = new Map<string, number[]>();

  constructor(docs: readonly SearchDoc[]) {
    for (const doc of docs) {
      const title = new Set(tokenize(doc.title));
      const body = new Set(tokenize(`${doc.snippet} ${doc.body ?? ''}`));
      const at = this.docs.push({ doc, title, body, folded: fold(doc.title) }) - 1;
      for (const word of new Set([...title, ...body])) {
        const list = this.vocabulary.get(word);
        if (list) list.push(at);
        else this.vocabulary.set(word, [at]);
      }
    }
  }

  get size(): number {
    return this.docs.length;
  }

  search(query: string, limit = 50): SearchHit[] {
    let words = tokenize(query);
    if (words.length > 1) words = words.filter((w) => w.length > 2 || /\d/.test(w));
    if (!words.length) return [];
    // Per query word: which documents it reaches and with what quality.
    const perWord: Map<number, number>[] = words.map((q) => {
      const reach = new Map<number, number>();
      for (const [word, ids] of this.vocabulary) {
        const s = wordScore(q, word);
        if (!s) continue;
        for (const id of ids) {
          const d = this.docs[id]!;
          const score = s * (d.title.has(word) ? 3 : 1);
          if (score > (reach.get(id) ?? 0)) reach.set(id, score);
        }
      }
      return reach;
    });
    const first = perWord[0]!;
    const hits: SearchHit[] = [];
    for (const [id, base] of first) {
      let score = base;
      let all = true;
      for (let i = 1; i < perWord.length; i++) {
        const s = perWord[i]!.get(id);
        if (!s) {
          all = false;
          break;
        }
        score += s;
      }
      if (!all) continue;
      const d = this.docs[id]!;
      if (d.folded.includes(words.join(' '))) score += 20;
      hits.push({ doc: d.doc, score });
    }
    hits.sort((a, b) => b.score - a.score || a.doc.title.localeCompare(b.doc.title, 'cs'));
    return hits.slice(0, limit);
  }
}

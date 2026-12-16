/**
 * Finding the material for a question: SQLite full-text search (FTS5, built
 * into node:sqlite) over light Czech stems without diacritics.
 *
 * The index is a separate in-memory database, built from public records on
 * first use and again whenever a record of a followed type arrives (or after
 * `maxAgeMs`, which also covers a reset done by another process). Ranking is
 * BM25 with the title weighted more; a hit counts only when it covers enough
 * of the question's words, so that "nevím" is an honest answer.
 */
import { DatabaseSync } from 'node:sqlite';
import { stems } from './czech.js';
import type { SourceDoc } from './sources.js';

export interface SearchHit {
  doc: SourceDoc;
  /** Part of the text that matches the question best. */
  excerpt: string;
  /** Share of the question's words found in the document, weighted by rarity, 0..1. */
  coverage: number;
  score: number;
}

export interface SearchOptions {
  limit?: number;
  /** Minimal weighted coverage of the question's words. Default 0.4. */
  minCoverage?: number;
  /** Characters of one excerpt. Default 700. */
  excerptChars?: number;
}

function chunks(text: string, size: number): string[] {
  const parts = text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const out: string[] = [];
  let current = '';
  for (const part of parts) {
    if (current && current.length + part.length + 1 > size) {
      out.push(current);
      current = '';
    }
    current = current ? `${current} ${part}` : part;
    while (current.length > size) {
      out.push(current.slice(0, size));
      current = current.slice(size);
    }
  }
  if (current) out.push(current);
  return out;
}

/** The best window of the text for the question stems. */
export function excerptOf(text: string, questionStems: Set<string>, size: number): string {
  const parts = chunks(text, Math.floor(size / 2));
  if (parts.length === 0) return '';
  let best = 0;
  let bestScore = -1;
  parts.forEach((part, index) => {
    const own = new Set(stems(part));
    let score = 0;
    for (const s of questionStems) if (own.has(s)) score += 1;
    if (score > bestScore) {
      best = index;
      bestScore = score;
    }
  });
  const picked = [parts[best], parts[best + 1]].filter(Boolean).join(' ');
  return picked.length > size ? `${picked.slice(0, size)}…` : picked;
}

export class SourceIndex {
  private db: DatabaseSync | null = null;
  private docs = new Map<string, SourceDoc>();
  private builtAt = 0;
  private dirty = true;

  constructor(
    private readonly load: () => SourceDoc[],
    private readonly now: () => number = Date.now,
    private readonly maxAgeMs = 5 * 60_000,
  ) {}

  /** Something changed: rebuild before the next search. */
  invalidate(): void {
    this.dirty = true;
  }

  get size(): number {
    this.ensure();
    return this.docs.size;
  }

  private ensure(): void {
    if (this.db && !this.dirty && this.now() - this.builtAt < this.maxAgeMs) return;
    this.db?.close();
    const db = new DatabaseSync(':memory:');
    db.exec(
      "CREATE VIRTUAL TABLE docs USING fts5(id UNINDEXED, title, body, tokenize = 'unicode61 remove_diacritics 2')",
    );
    const insert = db.prepare('INSERT INTO docs (id, title, body) VALUES (?, ?, ?)');
    const docs = new Map<string, SourceDoc>();
    db.exec('BEGIN');
    for (const doc of this.load()) {
      docs.set(doc.id, doc);
      insert.run(doc.id, stems(doc.title).join(' '), stems(doc.text).join(' '));
    }
    db.exec('COMMIT');
    this.db = db;
    this.docs = docs;
    this.builtAt = this.now();
    this.dirty = false;
  }

  search(question: string, options: SearchOptions = {}): SearchHit[] {
    const limit = options.limit ?? 5;
    const minCoverage = options.minCoverage ?? 0.4;
    const size = options.excerptChars ?? 700;
    const unique = [...new Set(stems(question))].filter((s) => /^[a-z0-9]+$/.test(s));
    if (unique.length === 0) return [];
    this.ensure();
    const db = this.db as DatabaseSync;
    // Each stem as a prefix query: the stemmer is light, a prefix catches the rest of the word.
    const match = unique.map((s) => (s.length >= 4 ? `${s}*` : s)).join(' OR ');
    const rows = db
      .prepare(
        'SELECT id, title, body, bm25(docs, 0, 3.0, 1.0) AS score FROM docs WHERE docs MATCH ? ORDER BY score LIMIT 40',
      )
      .all(match) as { id: string; title: string; body: string; score: number }[];
    const questionStems = new Set(unique);
    // Coverage is weighted by how rare a word is in the material (IDF): a hit on
    // "Beroun", which is everywhere, counts less than a hit on "rozhledna".
    const total = this.docs.size || 1;
    const countStmt = db.prepare('SELECT COUNT(*) AS n FROM docs WHERE docs MATCH ?');
    const weight = new Map(
      unique.map((s) => {
        const { n } = countStmt.get(s.length >= 4 ? `${s}*` : s) as { n: number };
        return [s, Math.log(1 + total / Math.max(n, 0.5))];
      }),
    );
    const all = unique.reduce((sum, s) => sum + (weight.get(s) ?? 0), 0) || 1;
    const hits: SearchHit[] = [];
    for (const row of rows) {
      const own = `${row.title} ${row.body}`.split(' ');
      const found = unique.filter((s) =>
        own.some((word) => (s.length >= 4 ? word.startsWith(s) : word === s)),
      );
      const coverage = found.reduce((sum, s) => sum + (weight.get(s) ?? 0), 0) / all;
      if (coverage < minCoverage) continue;
      const doc = this.docs.get(row.id);
      if (!doc) continue;
      hits.push({
        doc,
        excerpt: excerptOf(doc.text || doc.title, questionStems, size),
        coverage,
        score: -row.score * (0.5 + coverage),
      });
    }
    return hits.sort((a, b) => b.score - a.score).slice(0, limit);
  }
}

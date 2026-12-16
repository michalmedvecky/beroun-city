/**
 * The spending cap of the whole demo and the question limit per identity.
 *
 * Before every paid call the caller reserves the worst case (estimated input
 * plus the maximum output). When spent + reserved + this call would go over
 * the daily cap, the call is not made at all. After the call the real price
 * from the token usage replaces the reservation. Kept in SQLite, by day in
 * Prague time, so a restart does not reset the cap.
 */
import type { RecordDb } from '../../records/db.js';
import type { AiConfig } from './config.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS ai_spend (
  day TEXT PRIMARY KEY,
  usd REAL NOT NULL DEFAULT 0,
  calls INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS assistant_questions (
  day TEXT NOT NULL,
  identity TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, identity)
);`;

export interface Usage {
  inputTokens: number;
  outputTokens: number;
}

export interface Reservation {
  day: string;
  usd: number;
}

/** "2026-12-16" in Prague time. */
export function pragueDay(ms: number): string {
  return new Date(ms).toLocaleDateString('sv-SE', { timeZone: 'Europe/Prague' });
}

/** Tokens of Czech text, pessimistic (about three characters a token). */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3) + 20;
}

export class Budget {
  private inflight = 0;

  constructor(
    private readonly db: RecordDb,
    private readonly config: AiConfig,
    private readonly now: () => number,
  ) {
    db.db.exec(SCHEMA);
  }

  priceOf(usage: Usage): number {
    return (
      (usage.inputTokens * this.config.priceInputPerMTok +
        usage.outputTokens * this.config.priceOutputPerMTok) /
      1_000_000
    );
  }

  spentToday(): { usd: number; calls: number; day: string } {
    const day = pragueDay(this.now());
    const row = this.db.get<{ usd: number; calls: number }>(
      'SELECT usd, calls FROM ai_spend WHERE day = :day',
      { day },
    );
    return { usd: row?.usd ?? 0, calls: row?.calls ?? 0, day };
  }

  /** Share of today's cap still free, 0..1 (for people: "Medvěd má dnes ještě sil"). */
  remainingShare(): number {
    if (this.config.dailyBudgetUsd <= 0) return 0;
    const left = this.config.dailyBudgetUsd - this.spentToday().usd - this.inflight;
    return Math.max(0, Math.min(1, left / this.config.dailyBudgetUsd));
  }

  /** Reserves the worst case of one call, or returns null when the cap would be exceeded. */
  reserve(inputTokens: number, maxOutputTokens: number): Reservation | null {
    const usd = this.priceOf({ inputTokens, outputTokens: maxOutputTokens });
    const today = this.spentToday();
    if (today.usd + this.inflight + usd > this.config.dailyBudgetUsd) return null;
    this.inflight += usd;
    return { day: today.day, usd };
  }

  /** The call happened: book the real price (or the reservation when usage is unknown). */
  settle(reservation: Reservation, usage: Usage | null): number {
    this.inflight = Math.max(0, this.inflight - reservation.usd);
    const usd = usage ? this.priceOf(usage) : reservation.usd;
    this.db.run(
      `INSERT INTO ai_spend (day, usd, calls) VALUES (:day, :usd, 1)
       ON CONFLICT(day) DO UPDATE SET usd = usd + :usd, calls = calls + 1`,
      { day: reservation.day, usd },
    );
    return usd;
  }

  /** The call did not happen (error before sending). */
  release(reservation: Reservation): void {
    this.inflight = Math.max(0, this.inflight - reservation.usd);
  }

  questionsToday(identity: string): number {
    return (
      this.db.get<{ count: number }>(
        'SELECT count FROM assistant_questions WHERE day = :day AND identity = :identity',
        { day: pragueDay(this.now()), identity },
      )?.count ?? 0
    );
  }

  /** Counts one question of the identity; false when the daily limit is used up. */
  takeQuestion(identity: string): boolean {
    if (this.questionsToday(identity) >= this.config.questionsPerIdentity) return false;
    this.db.run(
      `INSERT INTO assistant_questions (day, identity, count) VALUES (:day, :identity, 1)
       ON CONFLICT(day, identity) DO UPDATE SET count = count + 1`,
      { day: pragueDay(this.now()), identity },
    );
    return true;
  }
}

/**
 * One request at a time with a minimum pause between them.
 *
 * The city website importer must be polite: no concurrency, at least three
 * seconds between requests. Everything that touches the site goes through one
 * `Throttle`; calls made at the same time simply wait in line.
 */
export interface Clock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

export const realClock: Clock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

export class Throttle {
  private tail: Promise<unknown> = Promise.resolve();
  private lastEnd: number | null = null;
  /** Largest number of tasks that ran at the same time. Tests check it is 1. */
  maxConcurrent = 0;
  private running = 0;

  constructor(
    /** Minimum pause between the end of one request and the start of the next, in ms. */
    private minGapMs: number,
    private readonly clock: Clock = realClock,
  ) {}

  /** Raises the gap (for example when robots.txt asks for a longer Crawl-delay). Never lowers it. */
  raiseGap(ms: number): void {
    if (ms > this.minGapMs) this.minGapMs = ms;
  }

  get gap(): number {
    return this.minGapMs;
  }

  run<T>(task: () => Promise<T>): Promise<T> {
    const result = this.tail.then(async () => {
      if (this.lastEnd !== null) {
        const wait = this.lastEnd + this.minGapMs - this.clock.now();
        if (wait > 0) await this.clock.sleep(wait);
      }
      this.running++;
      this.maxConcurrent = Math.max(this.maxConcurrent, this.running);
      try {
        return await task();
      } finally {
        this.running--;
        this.lastEnd = this.clock.now();
      }
    });
    // A failed task must not block the next one.
    this.tail = result.catch(() => undefined);
    return result;
  }
}

import type { Throttle } from './throttle.js';

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export interface HttpOptions {
  throttle: Throttle;
  fetchImpl?: FetchLike;
  userAgent?: string;
  timeoutMs?: number;
}

/** A neutral agent string; set IMPORT_USER_AGENT to change it. */
export const DEFAULT_USER_AGENT = 'Mozilla/5.0 (compatible; open-data-demo-importer/0.1; one-off)';

/** Plain HTTP GET, one at a time, through a throttle. */
export class PoliteHttp {
  private readonly fetchImpl: FetchLike;
  private readonly userAgent: string;
  private readonly timeoutMs: number;
  readonly throttle: Throttle;
  /** Addresses requested, in order. Kept for the log and for tests. */
  readonly requested: string[] = [];

  constructor(options: HttpOptions) {
    this.throttle = options.throttle;
    this.fetchImpl = options.fetchImpl ?? ((url, init) => fetch(url, init));
    this.userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  async text(url: string, headers: Record<string, string> = {}): Promise<string> {
    const response = await this.response(url, headers);
    return response.text();
  }

  async json<T>(url: string, headers: Record<string, string> = {}): Promise<T> {
    const response = await this.response(url, { accept: 'application/json', ...headers });
    return (await response.json()) as T;
  }

  async bytes(url: string, headers: Record<string, string> = {}): Promise<Uint8Array> {
    const response = await this.response(url, headers);
    return new Uint8Array(await response.arrayBuffer());
  }

  private response(url: string, headers: Record<string, string>): Promise<Response> {
    return this.throttle.run(async () => {
      this.requested.push(url);
      const response = await this.fetchImpl(url, {
        headers: { 'user-agent': this.userAgent, ...headers },
        signal: AbortSignal.timeout(this.timeoutMs),
        redirect: 'follow',
      });
      if (!response.ok) throw new Error(`${url}: odpověď ${response.status}`);
      return response;
    });
  }
}

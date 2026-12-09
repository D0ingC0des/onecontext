// Meko allows 60 requests/min per API key (burst 10). Token bucket + retry on PAT_RATE_LIMITED.
export interface RateLimiterOptions {
  perMinute?: number;
  burst?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

export class RateLimiter {
  private tokens: number;
  private last: number;
  private readonly ratePerMs: number;
  private readonly burst: number;
  private readonly now: () => number;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(opts: RateLimiterOptions = {}) {
    this.burst = opts.burst ?? 10;
    this.ratePerMs = (opts.perMinute ?? 60) / 60_000;
    this.now = opts.now ?? Date.now;
    this.sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.tokens = this.burst;
    this.last = this.now();
  }

  async take(): Promise<void> {
    for (;;) {
      const t = this.now();
      this.tokens = Math.min(this.burst, this.tokens + (t - this.last) * this.ratePerMs);
      this.last = t;
      if (this.tokens >= 1) {
        this.tokens -= 1;
        return;
      }
      await this.sleep(Math.ceil((1 - this.tokens) / this.ratePerMs));
    }
  }
}

export async function withRetry<T>(fn: () => Promise<T>, isRateLimited: (e: unknown) => boolean, sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms)), attempts = 4): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i + 1 >= attempts || !isRateLimited(e)) throw e;
      await sleep(1000 * 2 ** i);
    }
  }
}

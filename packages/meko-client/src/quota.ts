// The Meko Free plan quota is lifetime, not monthly. Track usage locally and stop at 80% of each limit.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

export type QuotaKind = 'context_search' | 'memory_search' | 'knowledgebase_search' | 'memory_add' | 'conversation_turn';

export const FREE_LIMITS: Record<QuotaKind, number> = {
  context_search: 1000,
  memory_search: 1000,
  knowledgebase_search: 1000,
  memory_add: 10000,
  conversation_turn: 1000,
};

export class QuotaExceededError extends Error {
  constructor(public readonly kind: QuotaKind, public readonly used: number, public readonly cap: number) {
    super(`Meko quota guard: ${kind} used ${used} of ${cap} allowed (80% of Free limit)`);
    this.name = 'QuotaExceededError';
  }
}

export class QuotaGuard {
  private usage: Partial<Record<QuotaKind, number>>;

  constructor(private readonly file: string | null = '.meko-usage.json', private readonly ratio = 0.8) {
    this.usage = file && existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Partial<Record<QuotaKind, number>>) : {};
  }

  used(kind: QuotaKind): number {
    return this.usage[kind] ?? 0;
  }

  check(kind: QuotaKind): void {
    const cap = Math.floor(FREE_LIMITS[kind] * this.ratio);
    if (this.used(kind) >= cap) throw new QuotaExceededError(kind, this.used(kind), cap);
  }

  record(kind: QuotaKind): void {
    this.usage[kind] = this.used(kind) + 1;
    if (this.file) writeFileSync(this.file, JSON.stringify(this.usage, null, 2));
  }

  snapshot(): Partial<Record<QuotaKind, number>> {
    return { ...this.usage };
  }
}

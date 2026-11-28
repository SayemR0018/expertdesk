export type RateLimitResult = { ok: true } | { ok: false; retryAfterMs: number };

export function createRateLimiter(limit: number, windowMs: number) {
  const buckets = new Map<string, number[]>();

  return {
    check(key: string, now = Date.now()): RateLimitResult {
      const windowStart = now - windowMs;
      const recent = (buckets.get(key) ?? []).filter((stamp) => stamp > windowStart);
      if (recent.length >= limit) {
        buckets.set(key, recent);
        return { ok: false, retryAfterMs: Math.max(0, recent[0] + windowMs - now) };
      }
      recent.push(now);
      buckets.set(key, recent);
      return { ok: true };
    },
  };
}

export const accessLimiter = createRateLimiter(8, 10 * 60 * 1000);
export const aiLimiter = createRateLimiter(12, 10 * 60 * 1000);

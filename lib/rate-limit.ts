import { readEnv } from "@/lib/config";

export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfterMs: number };

type Bucket = { tokens: number; updatedAt: number };

/**
 * In-memory token bucket. One process, one map.
 * A full bucket allows `capacity` requests immediately, then refills linearly
 * across `windowMs`. Cold starts and extra server instances each have their own map.
 */
export function createRateLimiter(options: {
  capacity: number;
  windowMs: number;
  now?: () => number;
}) {
  const { capacity, windowMs } = options;
  const now = options.now ?? Date.now;
  const rate = capacity / windowMs;
  const buckets = new Map<string, Bucket>();

  function take(id: string): RateLimitResult {
    const time = now();
    let bucket = buckets.get(id);
    if (!bucket) {
      bucket = { tokens: capacity, updatedAt: time };
      buckets.set(id, bucket);
    } else {
      const elapsed = Math.max(0, time - bucket.updatedAt);
      bucket.tokens = Math.min(capacity, bucket.tokens + elapsed * rate);
      bucket.updatedAt = time;
    }

    if (buckets.size > 5000) {
      for (const [key, value] of buckets) {
        if (time - value.updatedAt > windowMs) buckets.delete(key);
        if (buckets.size <= 4000) break;
      }
    }

    if (bucket.tokens < 1) {
      return { ok: false, retryAfterMs: Math.max(1, Math.ceil((1 - bucket.tokens) / rate)) };
    }
    bucket.tokens -= 1;
    return { ok: true, remaining: Math.floor(bucket.tokens) };
  }

  return { take };
}

export type RateLimiter = ReturnType<typeof createRateLimiter>;

let singleton: RateLimiter | null = null;

export function getRateLimiter(): RateLimiter {
  if (!singleton) {
    const env = readEnv();
    singleton = createRateLimiter({
      capacity: env.rateLimitCapacity,
      windowMs: env.rateLimitWindowMs,
    });
  }
  return singleton;
}

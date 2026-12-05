import { createRateLimiter } from "@/lib/rate-limit";
import { describe, expect, it } from "vitest";

describe("token bucket", () => {
  it("allows a burst, then blocks until the window refills", () => {
    let now = 1_000;
    const limiter = createRateLimiter({ capacity: 2, windowMs: 1_000, now: () => now });
    expect(limiter.take("203.0.113.4")).toMatchObject({ ok: true, remaining: 1 });
    expect(limiter.take("203.0.113.4")).toMatchObject({ ok: true, remaining: 0 });
    const blocked = limiter.take("203.0.113.4");
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.retryAfterMs).toBeGreaterThan(0);

    now += 500;
    expect(limiter.take("203.0.113.4").ok).toBe(true);
    expect(limiter.take("203.0.113.4").ok).toBe(false);
  });

  it("keeps a separate bucket per address", () => {
    const limiter = createRateLimiter({ capacity: 1, windowMs: 10_000, now: () => 0 });
    expect(limiter.take("a").ok).toBe(true);
    expect(limiter.take("b").ok).toBe(true);
    expect(limiter.take("a").ok).toBe(false);
  });
});

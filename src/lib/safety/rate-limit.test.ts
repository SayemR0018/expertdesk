import { describe, expect, it } from "vitest";
import { createRateLimiter } from "@/lib/safety/rate-limit";

describe("rate limiter", () => {
  it("allows a burst, then blocks until the window moves, per key", () => {
    const limiter = createRateLimiter(2, 1000);
    expect(limiter.check("a", 0).ok).toBe(true);
    expect(limiter.check("a", 10).ok).toBe(true);
    expect(limiter.check("a", 20).ok).toBe(false);
    expect(limiter.check("b", 20).ok).toBe(true);
    expect(limiter.check("a", 1001).ok).toBe(true);
  });
});

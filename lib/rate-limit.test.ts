import { afterEach, describe, expect, it, vi } from "vitest";
import { createLimiter } from "./rate-limit";

afterEach(() => {
  vi.useRealTimers();
});

describe("createLimiter", () => {
  it("stops one address at the limit, leaves others alone and starts over after a minute", () => {
    vi.useFakeTimers();
    const limiter = createLimiter(2);

    expect(limiter.limit("a").success).toBe(true);
    expect(limiter.limit("a")).toMatchObject({ remaining: 0, success: true });
    expect(limiter.limit("a").success).toBe(false);
    expect(limiter.limit("b").success).toBe(true);

    vi.advanceTimersByTime(60_000);
    expect(limiter.limit("a").success).toBe(true);
  });
});

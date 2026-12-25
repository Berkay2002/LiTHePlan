import { describe, expect, it, vi } from "vitest";
import { getCourseBlocksForPeriod } from "@/lib/term-plan-schedule";
import { EXAMPLE_TERM, findExample } from "./example";

vi.mock("server-only", () => ({}));

describe("the example on How it works", () => {
  it("stands where the words say, beside a place that courses fit", () => {
    const example = findExample();
    if (!example) {
      throw new Error("no course changes block");
    }
    const { course, fits, from, open, to } = example;
    const blocks = (period: 1 | 2) =>
      getCourseBlocksForPeriod(course, period, EXAMPLE_TERM);
    expect(blocks(1)).toEqual([from]);
    expect(blocks(2)).toEqual([to]);
    expect(blocks(open.period)).not.toContain(open.block);
    expect(fits).toBeGreaterThan(0);
  });
});

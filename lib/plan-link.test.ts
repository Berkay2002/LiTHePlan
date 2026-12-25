import { describe, expect, it } from "vitest";
import { decodePlan, encodePlan } from "./plan-link";

describe("plan links", () => {
  it("round-trips a plan and skips empty terms", () => {
    const codes = { 7: ["TDDE01", "TSBK07"], 8: [], 9: ["TNM067"] };
    const segment = encodePlan(codes);

    expect(segment).toBe("7-TDDE01-TSBK07_9-TNM067");
    expect(decodePlan(segment)).toEqual(codes);
  });

  it("stays short for a full plan of fifteen courses", () => {
    const five = (prefix: string) =>
      [1, 2, 3, 4, 5].map((number) => `${prefix}0${number}`);
    const segment = encodePlan({
      7: five("TDDE"),
      8: five("TSBK"),
      9: five("TNM0"),
    });

    expect(segment.length).toBeLessThan(120);
  });

  it.each([
    "",
    "abc",
    "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
    "7",
    "6-TDDE01",
    "7-TDDE01_7-TSBK07",
    "7-TDDE01_8-TDDE01",
    "7-<script>",
    "7-tdde01",
  ])("rejects %j", (segment) => {
    expect(decodePlan(segment)).toBeNull();
  });
});

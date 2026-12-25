import { describe, expect, it } from "vitest";
import { readMaybe, toggleMaybe } from "./maybe-list";

describe("the courses not decided on", () => {
  it("reads what is saved, and nothing from what can't be a list", () => {
    expect(readMaybe('["TDDE01","TBMI26"]')).toEqual(["TDDE01", "TBMI26"]);
    expect(readMaybe('["TDDE01",7,null,"TDDE01"]')).toEqual(["TDDE01"]);
    for (const text of [null, "", "{", "7", '{"TDDE01":true}']) {
      expect(readMaybe(text)).toEqual([]);
    }
  });

  it("puts the newest last, takes one out, and lets the oldest go at 40", () => {
    expect(toggleMaybe(["A"], "B")).toEqual(["A", "B"]);
    expect(toggleMaybe(["A", "B"], "A")).toEqual(["B"]);
    const full = Array.from({ length: 40 }, (_, index) => `C${index}`);
    const next = toggleMaybe(full, "NEW");
    expect(next).toHaveLength(40);
    expect(next[0]).toBe("C1");
    expect(next.at(-1)).toBe("NEW");
  });
});

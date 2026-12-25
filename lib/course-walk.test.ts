import { describe, expect, it } from "vitest";
import { readWalk, stepOf } from "./course-walk";

const walk = { from: "/courses?term=7", ids: ["A", "B", "C"], label: "Term 7" };

describe("the walk through a list", () => {
  it("knows what is next to a course", () => {
    expect(stepOf(walk, "A")).toEqual({ at: 1, next: "B", previous: null });
    expect(stepOf(walk, "B")).toEqual({ at: 2, next: "C", previous: "A" });
    expect(stepOf(walk, "C")).toEqual({ at: 3, next: null, previous: "B" });
  });

  it("isn't there for a course outside it, or a list of one", () => {
    expect(stepOf(walk, "D")).toBeNull();
    expect(stepOf({ ...walk, ids: ["A"] }, "A")).toBeNull();
  });

  it("reads only what is a walk on this site", () => {
    expect(readWalk(JSON.stringify(walk))).toEqual(walk);
    for (const text of [
      null,
      "",
      "{",
      "[]",
      '"x"',
      JSON.stringify({ ...walk, ids: "ABC" }),
      JSON.stringify({ ...walk, ids: [1] }),
      JSON.stringify({ ...walk, from: "https://evil.example" }),
      JSON.stringify({ ...walk, from: "//evil.example" }),
    ]) {
      expect(readWalk(text)).toBeNull();
    }
  });
});

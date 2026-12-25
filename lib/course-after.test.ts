import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import type { Catalogue } from "@/types/course";
import {
  countAfter,
  endOf,
  idsAfter,
  listLater,
  sayAfter,
  sayGiven,
  termAt,
} from "./course-after";

const { courses } = data as unknown as Catalogue;
const get = (...ids: string[]) =>
  ids.map((id) => {
    const course = courses.find((one) => one.id === id);
    if (!course) {
      throw new Error(`${id} is not in the catalogue`);
    }
    return course;
  });

describe("idsAfter", () => {
  it("has each course once, those the page itself names first", () => {
    const details = { continues: { ids: ["B", "A"] }, opens: ["A", "C", "X"] };
    expect(idsAfter("X", details)).toEqual(["B", "A", "C"]);
  });
});

describe("what comes after a course", () => {
  const [learning] = get("TDDE01");
  const later = listLater(get("TDDE15", "TDDE70", "TDDE91", "TSIT06"));

  it("is everything in term 7, and nothing in term 9", () => {
    const [autumn, last] = learning.offerings.map(endOf);
    expect([termAt(autumn), termAt(last)]).toEqual([7, 9]);
    expect(countAfter(later, autumn)).toBe(4);
    // TSIT06 stands beside it in the last period: that is not after
    expect(countAfter(later, last)).toBe(0);
  });

  it("puts a course given twice where it is given last", () => {
    expect(later.map(({ id }) => id)).toEqual([
      "TDDE70",
      "TDDE15",
      "TDDE91",
      "TSIT06",
    ]);
  });

  it("ends a course that goes on in the next term there", () => {
    expect(
      endOf({
        campus: "Linköping",
        continues: { periods: { 1: [2] }, term: 8 },
        periods: { 2: [1] },
        term: 7,
      })
    ).toBe(2);
  });

  it("says how many", () => {
    expect(sayAfter(14, 14)).toBe("all 14 come after it");
    expect(sayAfter(1, 3)).toBe("1 of the 3 comes after it");
    expect(sayAfter(0, 14)).toBe("none of the 14 comes after it");
    expect(sayGiven(7, 10)).toBe("7 are given after it");
    expect(sayGiven(0, 1)).toBe("but not after it");
    expect(sayAfter(0, 1)).toBe("it doesn’t come after");
  });
});

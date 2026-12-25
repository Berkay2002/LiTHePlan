import { describe, expect, it } from "vitest";
import details from "@/data/course-details.json";
import data from "@/data/courses.json";
import type { Catalogue } from "@/types/course";
import {
  countAfter,
  endOf,
  idsAfter,
  isFor,
  listLater,
  NAMED_IN_SWEDISH,
  sayAfter,
  sayGiven,
  sayNaming,
  sortLater,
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
    const details = {
      continues: { ids: ["B", "A"], text: "B and A" },
      opens: ["A", "C", "X"],
    };
    expect(idsAfter("X", details)).toEqual(["B", "A", "C"]);
  });

  it("isn’t sure of a course whose name stands beside another code", () => {
    // "TMPR01: Wood – Realisation", "TMKA04: Wood – Innovation": the last one's name is TMKA13's today
    expect(idsAfter("TMKT80", details.TMKT80)).toEqual(["TMPR01"]);
    expect(idsAfter("TMPR01", details.TMPR01)).toEqual([]);
    // Named in a sentence, with another code after it
    expect(idsAfter("TDDD56", details.TDDD56)).toEqual(["TDDE65"]);
  });

  it("names those that stand only on the Swedish page", () => {
    for (const [id, other] of Object.entries(NAMED_IN_SWEDISH)) {
      const { ids, text } = details[id as "TETS37"].continues;
      const [{ name }] = get(other);
      expect(ids).toContain(other);
      expect(text).not.toContain(name);
      expect(text).not.toContain(other);
    }
  });
});

describe("what comes after a course", () => {
  const [learning] = get("TDDE01");
  const later = listLater(get("TDDE15", "TDDE70", "TDDE91", "TSIT06"));

  it("is everything in term 7, and nothing in term 9", () => {
    const [autumn, last] = learning.offerings.map(endOf);
    expect([termAt(autumn), termAt(last)]).toEqual([7, 9]);
    expect(countAfter(later, "civilingenjör", autumn)).toBe(4);
    // TSIT06 stands beside it in the last period: that is not after
    expect(countAfter(later, "civilingenjör", last)).toBe(0);
  });

  it("counts only the terms that students of the same kind have", () => {
    const laterThan = (id: "TMKM90" | "TPPE82") =>
      listLater(get(...idsAfter(id, details[id])));
    const [autumn] = get("TMKM90")[0].offerings.map(endOf);
    // TMKO02 is given again in term 9, for master's students
    expect(countAfter(laterThan("TMKM90"), "civilingenjör", autumn)).toBe(3);
    expect(countAfter(laterThan("TMKM90"), "master", autumn)).toBe(
      laterThan("TMKM90").filter((one) => isFor(one, "master")).length
    );
    // TPPE83 stands in a master's programme only
    const [first] = get("TPPE82")[0].offerings.map(endOf);
    expect(countAfter(laterThan("TPPE82"), "civilingenjör", first)).toBe(1);
    expect(
      laterThan("TPPE82")
        .filter((one) => !isFor(one, "civilingenjör"))
        .map(({ id }) => id)
    ).toEqual(["TPPE83"]);
  });

  it("puts a course given twice where it is given last", () => {
    expect(sortLater(later, "civilingenjör").map(({ id }) => id)).toEqual([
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
    expect([0, 1, 2].map((count) => sayAfter(count, 2))).toEqual([
      "neither comes after it",
      "1 of the 2 comes after it",
      "both come after it",
    ]);
    expect(sayGiven(0, 2)).toBe("but neither is given after it");
  });

  it("says how many name it", () => {
    expect(sayNaming(1, 1)).toBe("It names");
    expect(sayNaming(1, 2)).toBe("One of them names");
    expect(sayNaming(2, 2)).toBe("Both name");
    expect(sayNaming(2, 5)).toBe("2 of them name");
    expect(sayNaming(6, 6)).toBe("They all name");
  });
});

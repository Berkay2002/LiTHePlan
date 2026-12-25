import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import { foldTerms } from "@/lib/compare";
import type { ListedCourse } from "@/types/course";
import { describeForMasters, describeVerdict, forStudent } from "./words";

const all = data.courses as unknown as ListedCourse[];
const pick = (...ids: string[]) =>
  ids.map((id) => {
    const course = all.find((one) => one.id === id);
    if (!course) {
      throw new Error(`${id} is not in the catalogue`);
    }
    return course;
  });
const verdict = (ids: string[], programme: string | null = null) => {
  const { courses, nameTerm } = forStudent(pick(...ids), programme);
  return describeVerdict(courses, nameTerm);
};

describe("without a programme", () => {
  it("tells master’s students when their terms are others", () => {
    expect(describeForMasters(pick("TDDE01", "TBMI26"), null)).toBe("");
    expect(describeForMasters(pick("TDDD04", "TDTS08"), "6CDDD")).toBe("");
    expect(describeForMasters(pick("NVFA09", "TAMS11"), null)).toContain(
      "an engineer’s terms"
    );
  });
});

describe("can they be taken together", () => {
  it("says in which terms, when any mix of them works", () => {
    expect(verdict(["TDDE01", "TBMI26"])).toEqual({
      how: "TDDE01 in term 7 or 9, TBMI26 in term 8",
      reasons: [],
      title: "Both fit",
    });
    expect(verdict(["TDDE01", "TBMI26", "TSBB34", "TDDD04"])).toMatchObject({
      how: "TDDE01 and TDDD04 in term 7 or 9, TBMI26 and TSBB34 in term 8",
      title: "All four fit",
    });
  });

  it("says which one goes where, when two want the same time", () => {
    // TDTS08 stands in term 9 only for a master's programme: engineers have it in term 7
    expect(verdict(["TDDD04", "TDTS08"])).toEqual({
      how: "TDDD04 in term 9, TDTS08 in term 7",
      reasons: [],
      title: "Both fit",
    });
    expect(verdict(["NVFA09", "TBMI19"]).how).toBe(
      "one in term 7, the other in term 9"
    );
  });

  it("says that only one counts when the university excludes the other", () => {
    expect(verdict(["TDDC17", "TNM096"]).title).toBe("Only one counts");
  });

  it("finds the most that fit, and why not all", () => {
    expect(verdict(["TDDC17", "TNM096", "TBMI26"])).toEqual({
      how: "without TDDC17 or TNM096",
      reasons: ["TDDC17 and TNM096 can’t both count in one degree."],
      title: "Two of the three fit",
    });
  });

  it("counts a master’s student’s terms from 1", () => {
    expect(verdict(["TDDE01", "TBMI26"], "6MICS").how).toBe(
      "TDDE01 in term 1 or 3, TBMI26 in term 2"
    );
  });
});

describe("terms laid over each other", () => {
  it("draws equal terms once", () => {
    const parts = foldTerms(pick("TDDE01", "TBMI26", "TDDD04"));
    expect(
      parts.map(({ courses, terms }) => [terms, courses.map(({ id }) => id)])
    ).toEqual([
      [
        [7, 9],
        ["TDDE01", "TDDD04"],
      ],
      [[8], ["TBMI26"]],
    ]);
  });
});

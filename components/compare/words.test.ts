import { describe, expect, it, vi } from "vitest";
import { asProfile } from "@/components/shared-plan/words";
import data from "@/data/courses.json";
import { drawTerms, placeTogether } from "@/lib/compare";
import { findPlanIssues } from "@/lib/plan-checks";
import type { ListedCourse } from "@/types/course";
import { EXAMPLES } from "./examples";
import { describeForMasters, describeVerdict, forStudent } from "./words";

vi.mock("server-only", () => ({}));

const all = data.courses as unknown as ListedCourse[];
const pick = (...ids: string[]) =>
  ids.map((id) => {
    const course = all.find((one) => one.id === id);
    if (!course) {
      throw new Error(`${id} is not in the catalogue`);
    }
    return course;
  });
const verdict = (ids: string[], programme: string | null = null) =>
  describeVerdict(forStudent(pick(...ids), programme));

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
      how: "TDTS08 in term 7, TDDD04 in term 9",
      reasons: [],
      title: "Both fit, in different terms",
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

describe("a time that the student’s own programme doesn’t have", () => {
  it("says “every time they are given” only when no plan has another", () => {
    // Both stand in term 9 for other engineering programmes, at times that don't clash
    expect(verdict(["TAMS32", "TAMS43"], "6CDDD")).toEqual({
      how: "unless you take TAMS43 in term 9",
      reasons: ["Only other programmes’ plans have that."],
      title: "They clash",
    });
    const isClash = ([a, b]: ListedCourse[]) =>
      placeTogether([a, b]).clashes.length > 0;
    for (const programme of [null, "6CDDD", "6CIII", "6MICS"]) {
      const student = forStudent(all, programme);
      const wrong = student.courses.flatMap((one, index) =>
        student.courses.slice(index + 1, index + 40).flatMap((other, after) => {
          const pair = [one, other];
          const full = [all[index], all[index + 1 + after]];
          if (!isClash(pair)) {
            return [];
          }
          const { how } = describeVerdict({
            all: full,
            courses: pair,
            nameTerm: student.nameTerm,
          });
          return how === "every time they are given" && !isClash(full)
            ? [`${one.id}-${other.id}`]
            : [];
        })
      );
      expect(wrong).toEqual([]);
    }
  });

  it("says when only master’s programmes have it", () => {
    expect(verdict(["NBID79", "TATA74"])).toMatchObject({
      reasons: ["Only master’s programmes’ plans have that."],
      title: "They clash",
    });
    expect(describeForMasters(pick("NBID79", "TATA74"), null)).toBe("");
  });

  it("says it of each pair among three", () => {
    expect(verdict(["TAMS32", "TAMS43", "TDDE01"], "6CDDD").reasons).toEqual([
      "TAMS32 and TAMS43 clash unless you take TAMS43 in term 9. Only other programmes’ plans have that.",
    ]);
  });
});

describe("a course given twice in one term", () => {
  it("names the period or the city that makes it fit, and draws that one", () => {
    expect(verdict(["NBIC60", "TEAE01"])).toMatchObject({
      how: "in term 7, if you take TEAE01 in period 1",
      title: "Both fit",
    });
    expect(verdict(["TSBK38", "TSFS03"])).toEqual({
      how: "in term 8, if you take TSBK38 in Norrköping",
      reasons: ["In two cities: TSBK38 in Norrköping, TSFS03 in Linköping."],
      title: "Both fit",
    });
  });

  it("never draws a clash under words that say it fits", () => {
    const twice = pick("TEAE01", "TSBK38", "NBID86");
    const { courses } = forStudent(all, null);
    for (const { id } of twice) {
      const one = courses.find((course) => course.id === id) as ListedCourse;
      for (const other of courses.filter((course) => course !== one)) {
        const pair = [one, other];
        const { title } = describeVerdict(forStudent(pair, null));
        const drawn = drawTerms(pair).answer.flatMap(
          ({ courses: here, terms }) =>
            findPlanIssues(
              asProfile({ 7: [], 8: [], 9: [], [terms[0]]: here }),
              null
            )
        );
        expect([
          id,
          other.id,
          title.includes("fit") && drawn.length > 0,
        ]).toEqual([id, other.id, false]);
      }
    }
  });
});

describe("the page before anything is chosen", () => {
  it("shows a pair that fits and one that clashes", () => {
    const [fits, clashes] = EXAMPLES.map((ids) => verdict(ids));
    expect(fits).toEqual({
      how: "in term 7 or 9",
      reasons: [],
      title: "Both fit",
    });
    expect(clashes).toMatchObject({
      how: "every time they are given",
      title: "They clash",
    });
  });
});

describe("two cities", () => {
  it("says so beside “both fit”, which is about time only", () => {
    expect(verdict(["TNM061", "TDDE01"]).reasons).toEqual([
      "In two cities: TNM061 in Norrköping, TDDE01 in Linköping.",
    ]);
    expect(verdict(["TDDE01", "TBMI26"]).reasons).toEqual([]);
  });
});

describe("terms laid over each other", () => {
  it("draws where they fit first, and then the term that can’t hold them", () => {
    const { against, answer } = drawTerms(
      forStudent(pick("TDDD04", "TDTS08"), null).courses
    );
    const read = (parts: typeof answer) =>
      parts.map(({ courses, terms }) => [terms, courses.map(({ id }) => id)]);
    expect(read(answer)).toEqual([
      [[7], ["TDTS08"]],
      [[9], ["TDDD04"]],
    ]);
    expect(read(against)).toEqual([[[7], ["TDDD04", "TDTS08"]]]);
  });

  it("draws equal terms once", () => {
    const parts = drawTerms(pick("TDDE01", "TBMI26", "TDDD04")).answer;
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

it("draws each course only in the term the answer puts it in", () => {
  const four = pick("TDDE01", "TSBK07", "TAMS17", "TEAE01");
  const { courses } = forStudent(four, null);
  const drawn = drawTerms(courses).answer.flatMap((part) =>
    part.courses.map(({ id }) => id)
  );
  expect(drawn.toSorted()).toEqual(four.map(({ id }) => id).toSorted());
});

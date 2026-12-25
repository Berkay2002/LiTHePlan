import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import { DEMO_PLANS } from "@/lib/demo-plans";
import type { ListedCourse } from "@/types/course";
import { createEmptyProfile } from "@/types/profile";
import {
  countPerPlace,
  describeCredits,
  describePlaces,
  describeTime,
  findContinuing,
  findFreeTerms,
  isHalfHere,
  joinRows,
  layoutTerm,
  listPeriod,
} from "./places";

const courses = data.courses as unknown as ListedCourse[];
const pick = (ids: string[]) =>
  ids.flatMap((id) => courses.find((course) => course.id === id) ?? []);

describe("layoutTerm", () => {
  it("draws a course that changes block as two pieces and a step", () => {
    const layout = layoutTerm(pick(["TSBK07"]), 8);
    expect(layout.steps).toMatchObject([{ from: 4, to: 1 }]);
    expect(layout.pieces).toHaveLength(2);
    expect(layout.gaps).toHaveLength(6);
  });

  it("draws a course on full time once, over all four blocks, and leaves split blocks apart", () => {
    const [full] = joinRows(layoutTerm(pick(["NBID87"]), 7).pieces);
    expect(full).toMatchObject({ block: 1, rows: 4 });
    const [course] = pick(["NBID87"]);
    const split = [1, 3].map((block) => ({
      block: block as 1 | 3,
      course,
      span: 1 as const,
      startsIn: 1 as const,
    }));
    expect(joinRows(split)).toHaveLength(2);
  });

  it("puts two courses in one place as a clash, and never loses a place", () => {
    const layout = layoutTerm(pick(DEMO_PLANS.half[7]), 7);
    expect(layout.clashes).toMatchObject([{ block: 2, period: 1 }]);
    const places =
      layout.gaps.length +
      layout.clashes.length +
      layout.pieces.reduce((sum, { span }) => sum + span, 0);
    expect(places).toBe(8);
  });
});

describe("listPeriod", () => {
  const ids = (codes: string[], term: 7 | 8 | 9, period: 1 | 2) => {
    const { groups, open } = listPeriod(pick(codes), term, period);
    return [groups.map((group) => group.map(({ course }) => course.id)), open];
  };

  it("lists in block order, with clashing courses in one group", () => {
    expect(ids(DEMO_PLANS.half[7], 7, 1)).toEqual([
      [["TDDD04", "TDTS08"], ["TDDE45"]],
      [1, 3],
    ]);
    expect(ids(DEMO_PLANS.half[7], 7, 2)).toEqual([[["TDDE01"]], [2, 3, 4]]);
  });

  it("doesn't group courses the university has coordinated", () => {
    expect(ids(["TATA55", "TATA74"], 7, 1)).toEqual([
      [["TATA55"], ["TATA74"]],
      [1, 2, 4],
    ]);
  });

  it("keeps courses without a block, and leaves every block open", () => {
    expect(ids(["TMPP02"], 7, 1)).toEqual([[["TMPP02"]], [1, 2, 3, 4]]);
  });

  it("joins a chain of clashes into one group", () => {
    // TDDD20 takes block 3, TSBK07 block 4, TDDE37 both.
    expect(ids(["TDDD20", "TSBK07", "TDDE37"], 8, 1)).toEqual([
      [["TDDD20", "TDDE37", "TSBK07"]],
      [1, 2],
    ]);
  });
});

it("shows both halves of a course that goes on into the next term", () => {
  const [course] = pick(["NBID72"]);
  expect(describeCredits(course, isHalfHere(course, 8))).toBe("15 hp in all");
  expect(findContinuing([course], 9)).toEqual([{ course, periods: [1] }]);
  expect(findContinuing([course], 8)).toEqual([]);
});

it("describes shared places", () => {
  expect(describePlaces([{ block: 2, period: 1 }])).toBe("period 1, block 2");
  expect(
    describePlaces([
      { block: 3, period: 1 },
      { block: 3, period: 2 },
    ])
  ).toBe("block 3 in both periods");
  expect(
    describePlaces([
      { block: 2, period: 1 },
      { block: 1, period: 2 },
    ])
  ).toBe("period 1, block 2 and period 2, block 1");
});

describe("countPerPlace", () => {
  it("counts exactly the courses that are given there and clash with nothing", () => {
    const plan = createEmptyProfile();
    plan.terms[7] = pick(DEMO_PLANS.half[7]);
    const counts = countPerPlace(
      courses,
      null,
      findFreeTerms(plan, courses),
      new Set(DEMO_PLANS.half[7])
    );
    for (const { block, period } of layoutTerm(plan.terms[7], 7).gaps) {
      expect(counts.get(`7-${period}-${block}`)).toBeGreaterThan(0);
    }
    // Taken, but TEAE01 is given in this place or in period 2, where it fits.
    expect(counts.get("7-1-2")).toBe(1);
  });
});

it("draws a course with a block in one of its two periods in both", () => {
  const { pieces, unplaced } = layoutTerm(pick(["TSIU51", "TINT02"]), 8);
  expect(pieces.map(({ course, startsIn }) => [course.id, startsIn])).toEqual([
    ["TSIU51", 1],
  ]);
  expect(unplaced.map(({ course, periods }) => [course.id, periods])).toEqual([
    ["TSIU51", [2]],
    ["TINT02", [1, 2]],
  ]);
});

it("describes a time in words", () => {
  expect(describeTime(pick(["TSBK07"])[0], 8)).toBe(
    "period 1, block 4, then period 2, block 1"
  );
});

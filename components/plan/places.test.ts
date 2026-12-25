import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import { DEMO_PLANS } from "@/lib/demo-plans";
import type { ListedCourse } from "@/types/course";
import { createEmptyProfile } from "@/types/profile";
import {
  countPerPlace,
  describeTime,
  findFreeTerms,
  layoutTerm,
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

it("describes a time in words", () => {
  expect(describeTime(pick(["TSBK07"])[0], 8)).toBe(
    "period 1, block 4, then period 2, block 1"
  );
});

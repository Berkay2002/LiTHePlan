import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import type { Course } from "@/types/course";
import { createEmptyProfile, type StudentProfile } from "@/types/profile";
import { DEMO_PLANS } from "./demo-plans";
import { findFits, findPlanIssues, fitsPlan } from "./plan-checks";
import type { PlanCodes } from "./plan-link";
import { evaluateProfile } from "./profile-evaluation";

const catalogue = new Map(
  (data.courses as unknown as Course[]).map((course) => [course.id, course])
);
const toPlan = (codes: PlanCodes): StudentProfile => ({
  ...createEmptyProfile(),
  terms: {
    7: codes[7].flatMap((id) => catalogue.get(id) ?? []),
    8: codes[8].flatMap((id) => catalogue.get(id) ?? []),
    9: codes[9].flatMap((id) => catalogue.get(id) ?? []),
  },
});

describe("findPlanIssues", () => {
  it("finds the one clash in the half-filled sample and counts its credits", () => {
    const plan = toPlan(DEMO_PLANS.half);

    expect(evaluateProfile(plan)).toMatchObject({
      advancedCredits: 42,
      totalCredits: 48,
    });
    expect(findPlanIssues(plan, catalogue)).toEqual([
      {
        blocks: [2],
        courseIds: ["TDDD04", "TDTS08"],
        period: 1,
        term: 7,
        type: "clash",
      },
    ]);
  });

  it("finds nothing wrong in the full sample of 90 hp", () => {
    const plan = toPlan(DEMO_PLANS.full);

    expect(evaluateProfile(plan).totalCredits).toBe(90);
    expect(findPlanIssues(plan, catalogue)).toEqual([]);
  });

  it("says when a spring course stands in an autumn term", () => {
    const issues = findPlanIssues(
      toPlan({ 7: ["TSBK07"], 8: [], 9: [] }),
      catalogue
    );

    expect(issues).toContainEqual({
      courseId: "TSBK07",
      givenIn: [8],
      otherAutumn: false,
      term: 7,
      type: "not-given",
    });
  });
});

describe("findFits", () => {
  const plan = toPlan(DEMO_PLANS.half);
  const course = (id: string) => catalogue.get(id) as Course;

  it("names the courses that already use the block", () => {
    // TSIT03: term 7, period 1, block 2, where the sample already has two courses; free in term 9.
    expect(findFits(plan, course("TSIT03"))).toEqual([
      { clashesWith: ["TDDD04", "TDTS08"], term: 7 },
      { clashesWith: [], term: 9 },
    ]);
    expect(fitsPlan(plan, course("TSIT03"))).toBe(true);
  });

  it("doesn't fit when every term it is given in is taken", () => {
    // TDDE62: term 8, period 1, block 4, taken by TSBK07.
    expect(fitsPlan(plan, course("TDDE62"))).toBe(false);
  });
});

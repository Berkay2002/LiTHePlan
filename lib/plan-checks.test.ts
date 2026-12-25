import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import type { Course } from "@/types/course";
import { createEmptyProfile, type StudentProfile } from "@/types/profile";
import { occasionsIn } from "./course-occasions";
import { DEMO_PLANS } from "./demo-plans";
import {
  findFits,
  findPlanIssues,
  findWaysOut,
  fitsPlan,
} from "./plan-checks";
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
        courseIds: ["TDDD04", "TDTS08"],
        places: [{ block: 2, period: 1 }],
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

describe("clashes", () => {
  it("names a pair once, with every place it shares", () => {
    const plan = toPlan({ 7: ["TATA55", "TDDE29"], 8: [], 9: [] });
    expect(findPlanIssues(plan, null)).toEqual([
      {
        courseIds: ["TATA55", "TDDE29"],
        places: [
          { block: 3, period: 1 },
          { block: 3, period: 2 },
        ],
        term: 7,
        type: "clash",
      },
    ]);
  });

  it("lets coordinated courses share their block", () => {
    const plan = toPlan({ 7: ["TATA55", "TATA74"], 8: [], 9: [] });
    expect(findPlanIssues(plan, catalogue)).toEqual([]);
  });

  it("offers a term that is free for either course", () => {
    const plan = toPlan(DEMO_PLANS.half);
    const [clash] = findPlanIssues(plan, catalogue);
    expect(
      clash.type === "clash" &&
        findWaysOut(plan, clash).map(({ course, term }) => [course.id, term])
    ).toEqual([
      ["TDDD04", 9],
      ["TDTS08", 9],
    ]);
  });

  it("offers the other occasion in the same term", () => {
    // TEAE01 is given in block 2 of period 1 and again in period 2; TDDD04 stands in period 1.
    const plan = toPlan({ 7: ["TEAE01"], 8: [], 9: [] });
    const [inTwo, inOne] = occasionsIn(plan.terms[7][0], 7);
    expect(inTwo.offerings?.[0].periods).toEqual({ 2: [2] });
    expect(inOne.offerings?.[0].periods).toEqual({ 1: [2] });
    plan.terms[7] = [inOne, catalogue.get("TDDD04") as Course];
    const [clash] = findPlanIssues(plan, catalogue);
    const [way] = clash.type === "clash" ? findWaysOut(plan, clash) : [];
    expect([way.course.id, way.term]).toEqual(["TEAE01", 7]);
    expect(way.course.offerings?.[0].periods).toEqual({ 2: [2] });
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

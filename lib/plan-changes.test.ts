import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import type { Course } from "@/types/course";
import { createEmptyProfile } from "@/types/profile";
import { occasionsIn } from "./course-occasions";
import { findPlanChanges } from "./plan-changes";
import { refreshPlan } from "./plan-store";

const catalogue = new Map(
  (data.courses as unknown as Course[]).map((course) => [course.id, course])
);
const today = (id: string) => catalogue.get(id) as Course;
const planWith = (term: 7 | 8 | 9, ...courses: Course[]) => {
  const plan = createEmptyProfile();
  plan.terms[term] = courses;
  return plan;
};
/** As the site saved courses in 2025: flat times, no offerings. */
const old = (id: string, facts: Partial<Course>): Course => ({
  ...today(id),
  offerings: undefined,
  ...facts,
});

describe("findPlanChanges", () => {
  it("is silent when nothing has changed", () => {
    expect(findPlanChanges(planWith(8, today("TSBK07")), catalogue)).toEqual(
      []
    );
    expect(
      findPlanChanges(
        planWith(
          8,
          old("TSBK07", { block: ["4", "1"], pace: "50%", period: ["1", "2"] })
        ),
        catalogue
      )
    ).toEqual([]);
  });

  it("tells credits, level and time apart", () => {
    const [change] = findPlanChanges(
      planWith(
        7,
        old("TDDE45", {
          block: ["1"],
          credits: 8,
          level: "grundnivå",
          pace: "100%",
          period: ["2"],
        })
      ),
      catalogue
    );
    expect(change).toMatchObject({
      courseId: "TDDE45",
      credits: { from: 8, to: 6 },
      level: { from: "grundnivå", to: "avancerad nivå" },
      time: { to: { id: "TDDE45" } },
    });
  });

  it("leaves a course that is gone to the plan's issues", () => {
    const gone = old("TDDE45", { id: "TANA09" });
    expect(findPlanChanges(planWith(7, gone), catalogue)).toEqual([]);
  });
});

it("keeps the time the student chose when a course is given twice in a term", () => {
  const [, second] = occasionsIn(today("TEAE01"), 7);
  const plan = refreshPlan(planWith(7, second), catalogue);
  expect(plan.terms[7][0].offerings?.[0].periods).toEqual({ 1: [2] });
  expect(findPlanChanges(planWith(7, second), catalogue)).toEqual([]);
});

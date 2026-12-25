import { describe, expect, it, vi } from "vitest";
import { layoutTerm } from "@/components/plan/places";
import { getCourse, listedById } from "@/lib/catalogue";
import { findPlanIssues } from "@/lib/plan-checks";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import { evaluateProfile } from "@/lib/profile-evaluation";
import { offeringsFor } from "@/lib/programme-offerings";
import { buildExample, EXAMPLE, planOf } from "./example";

vi.mock("server-only", () => ({}));

const { moved, plan: codes, programme } = EXAMPLE;
const plan = planOf(codes);

/** The landing page tells these things with this plan. After a yearly update another course may have to take over. */
describe("the plan on the landing page", () => {
  it("is a whole plan without a fault, from the programme's own courses", () => {
    expect(findPlanIssues(plan, listedById)).toEqual([]);
    expect(evaluateProfile(plan)).toMatchObject({ totalCredits: 90 });
    for (const term of MASTER_PROGRAM_TERMS) {
      for (const id of codes[term]) {
        const course = getCourse(id);
        expect(
          course?.inProgrammes.some(({ code }) => code === programme) &&
            offeringsFor(course, programme).some((one) => one.term === term),
          `${id} in term ${term}`
        ).toBe(true);
      }
    }
  });

  it("had one clash, which the move ended", () => {
    const before = planOf({
      ...codes,
      [moved.from]: [...codes[moved.from], moved.id],
      [moved.to]: codes[moved.to].filter((id) => id !== moved.id),
    });
    const issues = findPlanIssues(before, listedById);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ term: moved.from, type: "clash" });
    expect(issues[0]).toHaveProperty(
      "courseIds",
      expect.arrayContaining([moved.id, moved.rival])
    );
  });

  it("moves to the same period and block, one piece each", () => {
    const placeOf = (id: string, term: 7 | 9) =>
      layoutTerm(plan.terms[term], term)
        .pieces.filter(({ course }) => course.id === id)
        .map(({ block, span, startsIn }) => ({ block, span, startsIn }));
    const place = placeOf(moved.id, moved.to);
    expect(place).toHaveLength(1);
    expect(place).toEqual(placeOf(moved.rival, moved.from));
  });

  it("has open places, and something fits in each", () => {
    const open = buildExample().flatMap((term) => term.open);
    expect(open.length).toBeGreaterThan(0);
    for (const { courses, names } of open) {
      expect(courses.length).toBeGreaterThan(0);
      expect(names).not.toBe("");
    }
  });
});

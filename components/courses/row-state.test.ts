import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import { occasionsIn } from "@/lib/course-occasions";
import { EMPTY_QUERY } from "@/lib/course-query";
import { findPlanIssues } from "@/lib/plan-checks";
import type { ListedCourse } from "@/types/course";
import { createEmptyTerms, type StudentProfile } from "@/types/profile";
import { listFilters } from "./active-filters";
import { describeElsewhere, findRowState } from "./row-state";

const course = (id: string) => {
  const found = (data.courses as unknown as ListedCourse[]).find(
    (one) => one.id === id
  );
  if (!found) {
    throw new Error(`${id} isn't in the data`);
  }
  return found;
};
const planWith = (term: 7 | 8 | 9, ...ids: string[]) =>
  ({
    metadata: {},
    terms: { ...createEmptyTerms(), [term]: ids.map(course) },
  }) as unknown as StudentProfile;
const stateOf = (
  id: string,
  plan: StudentProfile,
  term: 7 | 8 | 9 | null = null
) => findRowState(course(id), plan, findPlanIssues(plan, null), term);

describe("a row and the plan", () => {
  it("speaks of the term where the course fits", () => {
    // In term 7 both are in period 2, block 1. TDDD12 is given in term 8 too, for some.
    expect(stateOf("TDDD12", planWith(7, "TDDE01"))).toMatchObject({
      clashesWith: "",
      inTerm: null,
      term: 8,
    });
  });

  it("says what is in the way in the term asked for", () => {
    expect(stateOf("TDDD12", planWith(7, "TDDE01"), 7)).toMatchObject({
      clashesWith: "TDDE01",
      term: 7,
    });
  });

  it("names three rivals as people do", () => {
    const plan = planWith(7, "TDDD04", "TDTS08", "TDDE01");
    expect(stateOf("TDDD38", plan, 7).clashesWith).toBe(
      "TDDD04, TDTS08 and TDDE01"
    );
  });

  it("knows where a planned course stands, and its clashes there", () => {
    expect(stateOf("TDDE01", planWith(7, "TDDE01", "TDDD12"))).toMatchObject({
      clashesWith: "TDDD12",
      inTerm: 7,
      term: 7,
    });
  });

  it("draws a course that is given twice in the term at the time the plan has it", () => {
    const twice = occasionsIn(course("TSBK38"), 8);
    expect(twice.length).toBe(2);
    for (const occasion of twice) {
      const plan = planWith(8);
      plan.terms[8] = [occasion];
      expect(stateOf("TSBK38", plan).drawn).toBe(occasion);
    }
  });

  it("names a course that can't be in the same degree, whichever of the two says it", () => {
    expect(stateOf("TNM108", planWith(8, "TDDE01")).excludedBy).toBe("TDDE01");
    expect(stateOf("TDDE01", planWith(8, "TNM108")).excludedBy).toBe("TNM108");
  });
});

describe("where a course is given", () => {
  it("is said when it isn't in Linköping", () => {
    const say = (id: string) =>
      describeElsewhere(course(id), course(id).offerings[0].campus);
    expect(say("TDDE01")).toBe("");
    expect(say("TGTU94")).toBe(", Norrköping");
    expect(say("TINT01")).toBe(", at a distance");
    expect(say("NBID72")).toBe(", at a workplace");
  });
});

describe("the filters in use", () => {
  it("are named one by one, and each can be taken away", () => {
    const query = {
      ...EMPTY_QUERY,
      block: 2,
      examsWithout: ["TEN"],
      period: 1,
      term: 7,
    } as const;
    const filters = listFilters(
      { ...query, examsWithout: ["TEN"] },
      undefined,
      (term) => term - 6
    );
    expect(filters.map(({ label }) => label)).toEqual([
      "Term 1",
      "Period 1, block 2",
      "No written exam",
    ]);
    expect(filters[2].without).toEqual({ examsWithout: [] });
  });
});

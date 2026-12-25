import { describe, expect, it, vi } from "vitest";
import {
  countPerPlace,
  findFreeTerms,
  layoutTerm,
} from "@/components/plan/places";
import { getCourse, listedById, listedCourses } from "@/lib/catalogue";
import { idsAfter } from "@/lib/course-after";
import { doCoursesConflict } from "@/lib/course-conflict-utils";
import { courseDetails } from "@/lib/course-details";
import { findPlanIssues } from "@/lib/plan-checks";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import { evaluateProfile } from "@/lib/profile-evaluation";
import { offeringsFor } from "@/lib/programme-offerings";
import {
  buildExample,
  CHOICE,
  CLOSE,
  EXAMPLE,
  FRIENDS,
  known,
  narrowDown,
  openPlaces,
  PAIR,
  planOf,
} from "./example";
import { measurePlan } from "./ruler";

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

  it("has as many courses for each place as the planner says", () => {
    const planned = new Set<string>(Object.values(codes).flat());
    const counts = countPerPlace(
      listedCourses,
      programme,
      findFreeTerms(plan, listedCourses),
      planned
    );
    expect(
      Object.fromEntries(
        openPlaces.map(({ courses, key }) => [key, courses.length])
      )
    ).toEqual(
      Object.fromEntries(openPlaces.map(({ key }) => [key, counts.get(key)]))
    );
  });

  it("takes any course that is offered, and no longer those against it", () => {
    const every = openPlaces.flatMap(({ courses, term }) =>
      courses.map((course) => ({ ...course, term }))
    );
    for (const one of every) {
      const fuller = structuredClone(plan);
      fuller.terms[one.term].push(known(one.id));
      expect(findPlanIssues(fuller, listedById), one.key).toEqual([]);
    }
    for (const one of every) {
      for (const other of every) {
        expect(one.against.includes(other.key)).toBe(
          one.key !== other.key && other.against.includes(one.key)
        );
      }
    }
  });

  it("measures more than the degree asks for", () => {
    const { area, evaluation, pieces } = measurePlan();
    expect(area).toBe("Datateknik");
    expect(evaluation.advancedCredits).toBeGreaterThanOrEqual(60);
    // The rulers of 30 and 60 hp lie along the first pieces, and all of those have to count
    expect(pieces).toHaveLength(15);
    expect(
      pieces.slice(0, 10).every(({ rank }) => rank === 0),
      "ten pieces in the huvudområde, avancerad nivå"
    ).toBe(true);
  });
});

describe("the other examples on the landing page", () => {
  it("gets shorter with every step of the search, and something is left", () => {
    const { fitting, steps } = narrowDown();
    const counts = [
      listedCourses.length,
      ...steps.map(({ courses }) => courses.length),
      fitting.length,
    ];
    expect(counts).toEqual([...new Set(counts)].sort((a, b) => b - a));
    // Four stand beside each other
    expect(fitting).toHaveLength(4);
  });

  it("has two courses that can't both count and never clash", () => {
    const [first, second] = PAIR.map(known);
    expect([...first.excludes, ...second.excludes]).toEqual(
      expect.arrayContaining([expect.stringMatching(PAIR.join("|"))])
    );
    expect(first.credits).toBe(second.credits);
    expect(doCoursesConflict(first, second)).toBe(true);
    const terms = PAIR.map((id) => known(id).offerings.map(({ term }) => term));
    expect(terms[0].filter((term) => terms[1].includes(term))).toEqual([]);
  });

  it("compares two courses that fit, with different hours", () => {
    const open = openPlaces.flatMap(({ courses }) =>
      courses.map(({ id }) => id)
    );
    expect(open).toEqual(expect.arrayContaining([...CHOICE]));
    const [first, second] = CHOICE.map((id) => known(id).hours?.scheduled);
    expect(first).toBeGreaterThan(0);
    expect(second).toBeGreaterThan(0);
    expect(first).not.toBe(second);
  });

  it("looks closely at a course with two terms, hours, and others after it", () => {
    const { hours, offerings } = known(CLOSE);
    expect(new Set(offerings.map(({ term }) => term)).size).toBe(2);
    expect(hours?.scheduled).toBeGreaterThan(0);
    expect(idsAfter(CLOSE, courseDetails(CLOSE)).length).toBeGreaterThan(1);
  });

  it("shares courses with a friend", () => {
    expect(Object.values(codes).flat()).toEqual(
      expect.arrayContaining(FRIENDS)
    );
  });
});

import { describe, expect, it, vi } from "vitest";
import {
  countPerPlace,
  findFreeTerms,
  layoutTerm,
} from "@/components/plan/places";
import rules from "@/data/programme-rules.json";
import { getCourse, listedById, listedCourses } from "@/lib/catalogue";
import { idsAfter } from "@/lib/course-after";
import { doCoursesConflict } from "@/lib/course-conflict-utils";
import { courseDetails } from "@/lib/course-details";
import { findPlanIssues } from "@/lib/plan-checks";
import { readGoals } from "@/lib/plan-goals";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import { evaluateProfile } from "@/lib/profile-evaluation";
import { offeringsFor } from "@/lib/programme-offerings";
import type { ProgrammeRules } from "@/types/programme-rules";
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

const { moved, plan: codes, profile, programme } = EXAMPLE;
const plan = planOf(codes);
const planned: string[] = Object.values(codes).flat();
const programmeRules = rules as unknown as ProgrammeRules;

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

  it("is enough for the degree, by the sums that the site counts", () => {
    const goals = readGoals(programmeRules)[programme];
    const { advancedByArea, advancedCredits, totalCredits } =
      evaluateProfile(plan);
    expect(totalCredits).toBeGreaterThanOrEqual(goals.total);
    expect(goals.advanced).not.toBeNull();
    expect(advancedCredits).toBeGreaterThanOrEqual(goals.advanced ?? 0);
    const [most] = advancedByArea.filter(({ area }) =>
      goals.areas.includes(area)
    );
    expect(most.credits).toBeGreaterThanOrEqual(goals.area);
  });

  it("has all that the programme demands in terms 7 to 9, and one whole profile", () => {
    const own = programmeRules.programmes.find(
      ({ code }) => code === programme
    );
    const placesOf = (id: string) =>
      known(id).inProgrammes.filter(({ code }) => code === programme);
    const compulsory = listedCourses.filter(({ inProgrammes }) =>
      inProgrammes.some(
        ({ code, ecv, specialisation }) =>
          code === programme &&
          ecv === "C" &&
          (specialisation === null || specialisation === profile)
      )
    );
    // The page names it, beside "a course in optimisation"
    expect(compulsory.map(({ id }) => id)).toContain("TDDD89");
    expect(planned).toEqual(
      expect.arrayContaining(compulsory.map(({ id }) => id))
    );
    for (const id of planned) {
      expect(
        placesOf(id).some(({ ecv }) => ecv !== "V"),
        `${id} counts in the degree`
      ).toBe(true);
    }

    const chosen = own?.profiles.find(({ code }) => code === profile);
    expect(planned).toEqual(
      expect.arrayContaining(chosen?.compulsory ?? ["no such profile"])
    );
    const inProfile = planned
      .filter((id) =>
        placesOf(id).some(({ specialisation }) => specialisation === profile)
      )
      .map(known);
    const sum = (courses: typeof inProfile) =>
      courses.reduce((total, { credits }) => total + credits, 0);
    const asked = (own?.rules ?? []).filter(
      ({ specialisations }) =>
        !specialisations || specialisations.includes(profile)
    );
    const choices = asked.filter(({ kind }) => kind === "one-of");
    expect(choices.length).toBeGreaterThan(0);
    for (const { choose, courses = [] } of choices) {
      expect(
        courses.filter((id) => planned.includes(id)).length
      ).toBeGreaterThanOrEqual(choose ?? 1);
    }
    const sums = asked.filter(
      ({ kind, minCredits, specialisations }) =>
        kind === "profile" && specialisations && minCredits
    );
    expect(sums).toHaveLength(1);
    for (const { minAdvancedCredits = 0, minCredits = 0 } of sums) {
      expect(sum(inProfile)).toBeGreaterThanOrEqual(minCredits);
      expect(
        sum(inProfile.filter(({ level }) => level === "avancerad nivå"))
      ).toBeGreaterThanOrEqual(minAdvancedCredits);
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
    for (const { courses } of open) {
      expect(courses.length).toBeGreaterThan(0);
    }
  });

  it("has as many courses for each place as the planner says", () => {
    const counts = countPerPlace(
      listedCourses,
      programme,
      findFreeTerms(plan, listedCourses),
      new Set(planned)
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
    const { area, evaluation, outside, pieces } = measurePlan();
    expect(area).toBe("Datateknik");
    expect(evaluation.advancedCredits).toBeGreaterThanOrEqual(60);
    // "All but TAOP88 count in Datateknik"
    expect(outside).toEqual(["TAOP88"]);
    // The rulers of 30 and 60 hp lie along the first pieces, and all of those have to count
    expect(pieces).toHaveLength(15);
    // Every piece is a course of its own
    expect(new Set(pieces.map(({ id }) => id)).size).toBe(15);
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
    // Three stand beside each other
    expect(fitting).toHaveLength(3);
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
    expect(planned).toEqual(expect.arrayContaining(FRIENDS));
  });
});

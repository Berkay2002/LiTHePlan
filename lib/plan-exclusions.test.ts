import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import { doCoursesConflict } from "@/lib/course-conflict-utils";
import type { CatalogueCourse, Course } from "@/types/course";
import { describeExclusion, findLeftOut } from "./plan-exclusions";
import { creditsIn, evaluateProfile } from "./profile-evaluation";

const courses = data.courses as unknown as CatalogueCourse[];
const pick = (...ids: string[]) =>
  ids.map((id) => {
    const course = courses.find((one) => one.id === id);
    if (!course) {
      throw new Error(`${id} is not in the catalogue`);
    }
    return course;
  });
const sumsOf = (terms: Record<7 | 8 | 9, Course[]>) =>
  evaluateProfile({
    created_at: new Date(0),
    id: "",
    metadata: { advanced_credits: 0, is_valid: true, total_credits: 0 },
    name: "",
    terms,
    updated_at: new Date(0),
  });

describe("courses that can't count together", () => {
  it("counts one of two, whichever of them names the other", () => {
    const sums = sumsOf({ 7: pick("TANA21"), 8: [], 9: pick("TANA24") });
    expect(sums.totalCredits).toBe(6);
    expect(sums.totalCourses).toBe(2);
    expect(sums.leftOut).toEqual(["TANA24"]);
    expect([7, 9].map((term) => creditsIn(sums, term as 7 | 9))).toEqual([
      6, 0,
    ]);
  });

  it("leaves out the one that stands in the way of two", () => {
    const sums = sumsOf({
      7: pick("TNM108", "TDDE01"),
      8: [],
      9: pick("TDDE15"),
    });
    expect(sums.leftOut).toEqual(["TNM108"]);
    expect(sums.advancedCredits).toBe(12);
  });

  it("counts the larger one, then the one on avancerad nivå", () => {
    const [first, second] = pick("TANA21", "TANA24");
    expect(findLeftOut([first, { ...second, credits: 8 }])).toEqual(
      new Set(["TANA21"])
    );
    expect(
      findLeftOut([first, { ...second, level: "avancerad nivå" }])
    ).toEqual(new Set(["TANA21"]));
  });

  it("lets a voluntary course take nobody's place", () => {
    const [first, second] = pick("TANA21", "TANA24");
    const voluntary = {
      ...first,
      inProgrammes: first.inProgrammes.map((row) => ({ ...row, ecv: "V" })),
    } as Course;
    const sums = sumsOf({ 7: [voluntary, second], 8: [], 9: [] });
    expect(sums.totalCredits).toBe(6);
    expect(sums.leftOut).toEqual([]);
  });

  it("never counts two that exclude each other, and leaves nobody out for nothing", () => {
    const leftOut = findLeftOut(courses);
    const counted = courses.filter(({ id }) => !leftOut.has(id));
    for (const course of courses) {
      expect(counted.some((other) => doCoursesConflict(course, other))).toBe(
        leftOut.has(course.id)
      );
    }
  });

  it("says which one the sums have", () => {
    expect(describeExclusion(["TANA21", "TANA24"], ["TANA24"])).toBe(
      "Only one of TANA21 and TANA24 counts in a degree. The sums here count TANA21."
    );
    expect(describeExclusion(["TANA21", "TANA24"], [])).toBe(
      "Only one of TANA21 and TANA24 counts in a degree."
    );
  });
});

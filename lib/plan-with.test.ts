import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import { addCourseToProfile } from "@/lib/profile-utils";
import type { Catalogue } from "@/types/course";
import type { StudentProfile } from "@/types/profile";
import { countCompulsory, findRoom, weighCourse } from "./plan-with";

const { courses } = data as unknown as Catalogue;
const get = (id: string) => {
  const course = courses.find((one) => one.id === id);
  if (!course) {
    throw new Error(`${id} is not in the catalogue`);
  }
  return course;
};
const empty: StudentProfile = {
  created_at: new Date(0),
  id: "",
  metadata: { advanced_credits: 0, is_valid: true, total_credits: 0 },
  name: "",
  terms: { 7: [], 8: [], 9: [] },
  updated_at: new Date(0),
};
const plan = addCourseToProfile(empty, get("TSBK07"), 8);

describe("weighCourse", () => {
  it("says the same before and after the course is added", () => {
    const course = get("TDDE01");
    const first = weighCourse(plan, course, 7);
    expect(first.before.totalCredits).toBe(6);
    expect(first.after.totalCredits).toBe(12);
    const added = weighCourse(addCourseToProfile(plan, course, 9), course, 7);
    expect(added.before.totalCredits).toBe(6);
    expect(added.after.totalCredits).toBe(12);
  });
});

describe("countCompulsory", () => {
  it("counts a specialisation's compulsory courses, each once", () => {
    const counts = countCompulsory(
      get("TDDE01"),
      "6CDDD",
      courses,
      new Set(["TSBK07"])
    );
    expect(counts.length).toBe(2);
    for (const { all, have } of counts) {
      expect(have).toBeGreaterThanOrEqual(1);
      expect(all).toBeGreaterThan(have);
    }
    expect(countCompulsory(get("TDDE01"), "6CMED", courses, new Set())).toEqual(
      []
    );
  });
});

describe("findRoom", () => {
  // TDTS08 stands in term 7, period 1, block 2, where TDDD04 wants to be
  const full = addCourseToProfile(empty, get("TDTS08"), 7);
  const byId = new Map(courses.map((one) => [one.id, one]));
  const [other] = [
    ...new Set(get("TDTS08").offerings.map(({ term }) => term)),
  ].filter((term) => term !== 7);

  it("moves the one in the way to another term it is given in", () => {
    const ways = findRoom(full, get("TDDD04"), 7, ["TDTS08"], byId);
    expect(ways.map(({ course, term }) => [course.id, term])).toEqual(
      other ? [["TDTS08", other]] : []
    );
  });

  it("offers nothing when two are in the way", () => {
    expect(
      findRoom(full, get("TDDD04"), 7, ["TDTS08", "TDDE01"], byId)
    ).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import { addCourseToProfile } from "@/lib/profile-utils";
import type { Catalogue } from "@/types/course";
import type { StudentProfile } from "@/types/profile";
import { findRoom, listCompulsory, weighCourse } from "./plan-with";

const { courses } = data as unknown as Catalogue;
const get = (id: string) => {
  const course = courses.find((one) => one.id === id);
  if (!course) {
    throw new Error(`${id} is not in the catalogue`);
  }
  return course;
};
const termOf = (id: string) => get(id).offerings[0].term;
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
    expect(added.insteadOf).toEqual([]);
    expect(added.isCounted).toBe(true);
  });

  it("counts only one of two that can’t both be in a degree", () => {
    const with21 = addCourseToProfile(empty, get("TANA21"), termOf("TANA21"));
    const { after, before, insteadOf, isCounted } = weighCourse(
      with21,
      get("TANA24"),
      termOf("TANA24")
    );
    expect(insteadOf).toEqual(["TANA21"]);
    expect([before.totalCredits, after.totalCredits]).toEqual([6, 6]);
    expect(isCounted).toBe(true);
  });
});

describe("a course that can't count together with one in the plan", () => {
  it("adds nothing to the sums", () => {
    const { after, before } = weighCourse(
      addCourseToProfile(empty, get("TANA21"), 7),
      get("TANA24"),
      9
    );
    expect(before.totalCredits).toBe(6);
    expect(after.totalCredits).toBe(6);
  });
});

describe("listCompulsory", () => {
  it("has a list for each specialisation where it is compulsory", () => {
    const lists = listCompulsory(get("TDDE01"), courses);
    const own = lists.filter(({ programme }) => programme === "6CDDD");
    expect(own.length).toBe(2);
    for (const { ids } of lists) {
      expect(ids).toContain("TDDE01");
      expect(new Set(ids).size).toBe(ids.length);
    }
    expect(lists.some(({ programme }) => programme === "6CMED")).toBe(false);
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

import { describe, expect, it } from "vitest";
import catalogue from "@/data/courses.json";
import type { ListedCourse } from "@/types/course";
import { countChanges, nearestCourses } from "./nearest-courses";

const courses = catalogue.courses as unknown as ListedCourse[];
const codes = (path: string) =>
  nearestCourses(path, courses).map(({ id }) => id);

describe("nearestCourses", () => {
  it("finds a code whatever the case and the separator", () => {
    expect(codes("/courses/tdde01")[0]).toBe("TDDE01");
    expect(codes("/course/TDDE-01")[0]).toBe("TDDE01");
    expect(codes("/course/TDDE%2001")[0]).toBe("TDDE01");
  });

  it("finds a code with a letter wrong, swapped or missing", () => {
    expect(codes("/course/TDEE01")).toContain("TDDE01");
    expect(codes("/course/TSKB07")).toContain("TSBK07");
    expect(codes("/course/TSBK0")).toContain("TSBK07");
  });

  it("doesn't suggest a code that only looks a little like it", () => {
    expect(codes("/course/NOPE99")).toEqual([]);
  });

  it("finds a course by its name", () => {
    expect(codes("/computer-graphics")).toContain("TSBK07");
  });

  it("guesses nothing from an address without a clue", () => {
    expect(codes("/")).toEqual([]);
    expect(codes("/wp-login.php")).toEqual([]);
    expect(codes("/%E0%A4%A")).toEqual([]);
    expect(codes("/admin")).toEqual([]);
  });

  it("never returns more than three", () => {
    expect(codes("/course/TDDE99").length).toBeLessThanOrEqual(3);
  });
});

it("counts a swap as one change", () => {
  expect(countChanges("TSKB07", "TSBK07")).toBe(1);
  expect(countChanges("", "ABC")).toBe(3);
});

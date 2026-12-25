import { describe, expect, it } from "vitest";
import type { Course } from "@/types/course";
import { getRelatedCourses } from "./course-utils";

const createCourse = (id: string, overrides: Partial<Course> = {}): Course => ({
  block: ["1"],
  campus: "Linköping",
  credits: 6,
  examination: ["TEN"],
  huvudomrade: "Matematik",
  id,
  level: "avancerad nivå",
  name: id,
  pace: "100%",
  period: ["1"],
  programs: ["Civilingenjör i datateknik"],
  term: ["7"],
  ...overrides,
});

describe("getRelatedCourses", () => {
  it("puts shared programmes and the same subject first, and leaves out courses with neither", () => {
    const related = getRelatedCourses(createCourse("TAAA00"), [
      createCourse("TAAA00"),
      createCourse("TBBB01", { huvudomrade: "Fysik" }),
      createCourse("TBBB02"),
      createCourse("TBBB03", { huvudomrade: "Fysik", programs: ["Annat"] }),
      createCourse("TBBB04", { programs: ["Annat"] }),
    ]);

    // Subject and programme 25, subject only 15, programme only 10
    expect(related.map(({ id }) => id)).toEqual(["TBBB02", "TBBB04", "TBBB01"]);
  });

  it("does not count two courses without a main field as the same subject", () => {
    const none = { huvudomrade: null, programs: ["A"] };
    expect(
      getRelatedCourses(createCourse("TAAA00", none), [
        createCourse("TBBB01", { ...none, programs: ["B"] }),
      ])
    ).toEqual([]);
  });
});

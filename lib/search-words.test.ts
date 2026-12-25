import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import type { Catalogue } from "@/types/course";
import {
  DESCRIPTION_ROOM,
  describeCourse,
  describeProgramme,
  TITLE_ROOM,
  titleCourse,
  titleProgramme,
} from "./search-words";

const { courses, programmes } = data as unknown as Catalogue;

describe("what a search result says", () => {
  const titles = [
    ...courses.map(titleCourse),
    ...programmes.map((one) => titleProgramme(one, "7 to 9")),
  ];
  const descriptions = [
    ...courses.map((course) =>
      describeCourse(course, "autumn 2027, spring 2028 and autumn 2028")
    ),
    ...programmes.map((one) =>
      describeProgramme(one, {
        courses: 164,
        specialisations: one.specialisations.length,
        terms: "7 to 9",
      })
    ),
  ];

  it("fits, and no two pages say the same", () => {
    expect(titles.filter(({ length }) => length > TITLE_ROOM)).toEqual([]);
    expect(
      descriptions.filter(({ length }) => length > DESCRIPTION_ROOM)
    ).toEqual([]);
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(descriptions).size).toBe(descriptions.length);
    expect(descriptions.every((text) => text.startsWith("Unofficial"))).toBe(
      true
    );
  });

  it("has the code first, and both names", () => {
    const course = courses.find(({ id }) => id === "TSBK07");
    expect(course && titleCourse(course)).toBe(
      "TSBK07 Computer Graphics (Datorgrafik) | LiTHePlan"
    );
    expect(course && describeCourse(course, "spring 2028")).toContain(
      "TSBK07 Computer Graphics (Datorgrafik), 6 hp at LiU. Given in spring 2028."
    );
  });
});

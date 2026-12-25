import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import { forProgramme } from "@/lib/course-query";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import { offeringsFor } from "@/lib/programme-offerings";
import { STUDY_PERIODS } from "@/lib/term-plan-schedule";
import type { CatalogueCourse } from "@/types/course";
import { countPerPlace } from "./places";

const courses = data.courses as unknown as CatalogueCourse[];
const everyTerm = new Map(
  courses.map(({ id }) => [id, [...MASTER_PROGRAM_TERMS]])
);

describe("countPerPlace", () => {
  it.each([
    "6CDDD",
    "6CMED",
    "6MTSL",
    null,
  ])("counts the offerings that %s’s students have", (programme) => {
    const counts = countPerPlace(
      courses.map((course) => forProgramme(course, programme)),
      programme,
      everyTerm,
      new Set()
    );
    const expected = new Map([...counts.keys()].map((key) => [key, 0]));
    for (const course of courses) {
      const isOwn = course.inProgrammes.some(({ code }) => code === programme);
      const places = new Set(
        offeringsFor(course, programme)
          .filter(
            ({ programmes }) =>
              !(programme && programmes) || programmes.includes(programme)
          )
          .flatMap(({ periods, term }) =>
            STUDY_PERIODS.flatMap((period) =>
              (periods[period] ?? []).map(
                (block) => `${term}-${period}-${block}`
              )
            )
          )
      );
      for (const key of isOwn || !programme ? places : []) {
        expected.set(key, (expected.get(key) ?? 0) + 1);
      }
    }
    expect(counts).toEqual(expected);
  });
});

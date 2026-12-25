import { readFileSync } from "node:fs";
import type { Catalogue, CatalogueCourse, RemovedCourse } from "@/types/course";

// Read straight from the file and counted here, so that a fault in the site's own search isn't repeated in its test.
const catalogue: Catalogue = JSON.parse(
  readFileSync("data/courses.json", "utf8")
);

export const allCourses = catalogue.courses;

export const removedCourses: RemovedCourse[] = JSON.parse(
  readFileSync("data/removed-courses.json", "utf8")
);

export const programmeName = (code: string) =>
  catalogue.programmes.find((programme) => programme.code === code)?.name ?? "";

const isGiven = (
  course: CatalogueCourse,
  programme: string,
  place: { block: number; period: 1 | 2; term: number }
) =>
  course.offerings.some(
    ({ periods, programmes, term }) =>
      term === place.term &&
      periods[place.period]?.includes(place.block) &&
      // A course given twice in a term says which programme has which occasion.
      (programmes?.includes(programme) ?? true)
  );

/** What a student may expect to find in one place of the timetable. */
export const coursesAt = (
  programme: string,
  place: { block: number; period: 1 | 2; term: number }
) =>
  allCourses
    .filter(
      (course) =>
        isGiven(course, programme, place) &&
        course.inProgrammes.some(
          ({ code, term }) => code === programme && term === place.term
        )
    )
    .map(({ id }) => id);

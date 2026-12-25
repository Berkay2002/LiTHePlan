import removed from "@/data/removed-courses.json";
import { withApostrophes } from "@/lib/apostrophes";
import type { RemovedCourse } from "@/types/course";

/** Courses that are no longer given, but stand in saved plans. */
export const removedCourses = withApostrophes(removed) as RemovedCourse[];

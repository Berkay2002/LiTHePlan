import { forProgramme } from "@/lib/course-query";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import type { ListedCourse } from "@/types/course";
import type { StudentProfile } from "@/types/profile";

/**
 * The plan's courses as they were saved: what the course list will most likely say about them. Too old to act on, but
 * good enough to keep the room for what the list decides, so that nothing moves when it comes.
 */
export const expectCourses = (
  plan: StudentProfile,
  programme: string | null,
  /** Codes the university has taken away since. */
  gone: Record<string, unknown> = {}
): ReadonlyMap<string, ListedCourse> =>
  new Map(
    MASTER_PROGRAM_TERMS.flatMap((term) => plan.terms[term])
      .filter(({ id }) => !(id in gone))
      .map((course) => [
        course.id,
        // Before December 2026 a course was saved without its offerings.
        course.offerings
          ? forProgramme(course as ListedCourse, programme)
          : (course as ListedCourse),
      ])
  );

/** Saved in a form that couldn't hold all of a course's times: the course list will redraw it, and say so. */
export const isOlder = (plan: StudentProfile): boolean =>
  MASTER_PROGRAM_TERMS.some((term) =>
    plan.terms[term].some(({ offerings }) => !offerings)
  );

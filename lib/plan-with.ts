import { doCoursesConflict } from "@/lib/course-conflict-utils";
import { findWaysOut, type WayOut } from "@/lib/plan-checks";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import {
  evaluateProfile,
  type ProfileEvaluation,
} from "@/lib/profile-evaluation";
import {
  addCourseToProfile,
  isCourseInProfile,
  removeCourseFromProfile,
} from "@/lib/profile-utils";
import type { Course, ListedCourse } from "@/types/course";
import type { StudentProfile } from "@/types/profile";

/** The plan's sums with a course in it and without it, whether it is there already or not. */
export function weighCourse(
  plan: StudentProfile,
  course: Course,
  term: MasterProgramTerm
): {
  after: ProfileEvaluation;
  before: ProfileEvaluation;
  /** The plan's own courses that can't count together with it. The sums leave out one side, as on My plan. */
  rivals: string[];
} {
  const without = isCourseInProfile(plan, course.id)
    ? removeCourseFromProfile(plan, course.id)
    : plan;
  return {
    after: evaluateProfile(addCourseToProfile(without, course, term)),
    before: evaluateProfile(without),
    rivals: MASTER_PROGRAM_TERMS.flatMap((one) => without.terms[one])
      .filter((other) => doCoursesConflict(course, other))
      .map(({ id }) => id),
  };
}

/** A specialisation's compulsory courses. */
export interface CompulsoryList {
  ids: string[];
  programme: string;
  /** Its code. */
  specialisation: string;
}

/** For every specialisation where the course is compulsory: all the courses that are, this one too. */
export function listCompulsory(
  course: Pick<ListedCourse, "inProgrammes">,
  courses: Pick<ListedCourse, "id" | "inProgrammes">[]
): CompulsoryList[] {
  const lists = new Map<string, CompulsoryList>();
  for (const { code, ecv, specialisation } of course.inProgrammes) {
    if (ecv === "C" && specialisation) {
      lists.set(`${code} ${specialisation}`, {
        ids: courses
          .filter(({ inProgrammes }) =>
            inProgrammes.some(
              (place) =>
                place.code === code &&
                place.ecv === "C" &&
                place.specialisation === specialisation
            )
          )
          .map(({ id }) => id),
        programme: code,
        specialisation,
      });
    }
  }
  return [...lists.values()];
}

/** The moves that make room for a course: what clashes with it there and is free at another time, this course reckoned in. */
export function findRoom(
  plan: StudentProfile,
  course: Course,
  term: MasterProgramTerm,
  clashesWith: string[],
  courses: ReadonlyMap<string, Course>
): WayOut[] {
  // With two in the way, moving either one alone makes no room
  if (clashesWith.length !== 1) {
    return [];
  }
  const without = isCourseInProfile(plan, course.id)
    ? removeCourseFromProfile(plan, course.id)
    : plan;
  return findWaysOut(
    addCourseToProfile(without, course, term),
    { courseIds: clashesWith, places: [], term, type: "clash" },
    courses
  );
}

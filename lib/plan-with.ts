import { findWaysOut, type WayOut } from "@/lib/plan-checks";
import type { MasterProgramTerm } from "@/lib/profile-constants";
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
): { after: ProfileEvaluation; before: ProfileEvaluation } {
  const without = isCourseInProfile(plan, course.id)
    ? removeCourseFromProfile(plan, course.id)
    : plan;
  return {
    after: evaluateProfile(addCourseToProfile(without, course, term)),
    before: evaluateProfile(without),
  };
}

export interface CompulsoryCount {
  /** How many courses the specialisation's plan marks as compulsory. */
  all: number;
  /** Those in the student's plan, and this one. */
  have: number;
  specialisation: string;
}

/** For each specialisation where the course is compulsory: how many of its compulsory courses the plan has with this one. */
export function countCompulsory(
  course: Pick<ListedCourse, "id" | "inProgrammes">,
  programme: string,
  courses: Iterable<ListedCourse>,
  planned: ReadonlySet<string>
): CompulsoryCount[] {
  const isIn = (one: ListedCourse["inProgrammes"][number]) =>
    one.code === programme && one.ecv === "C" && one.specialisation !== null;
  const wanted = new Set(
    course.inProgrammes.filter(isIn).map((place) => place.specialisation)
  );
  const lists = new Map<string, Set<string>>();
  for (const { id, inProgrammes } of wanted.size > 0 ? courses : []) {
    for (const place of inProgrammes) {
      if (isIn(place) && wanted.has(place.specialisation)) {
        const key = `${place.specialisation}`;
        lists.set(key, (lists.get(key) ?? new Set()).add(id));
      }
    }
  }
  return [...lists].map(([specialisation, ids]) => ({
    all: ids.size,
    have: [...ids].filter((id) => id === course.id || planned.has(id)).length,
    specialisation,
  }));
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

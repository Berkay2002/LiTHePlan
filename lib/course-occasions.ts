import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import {
  courseAppearsInPeriod,
  getCourseBlocksForPeriod,
  STUDY_PERIODS,
} from "@/lib/term-plan-schedule";
import type { Course, Offering } from "@/types/course";

/** When a course is read in a term, as text that can be compared: "4|1", "2|-" (not in period 2), "|" (no blocks set). */
export const timeKey = (course: Course, term: MasterProgramTerm): string =>
  STUDY_PERIODS.map((period) =>
    courseAppearsInPeriod(course, period, term)
      ? getCourseBlocksForPeriod(course, period, term).join()
      : "-"
  ).join("|");

const withFirst = <C extends Course>(course: C, first: Offering): C => ({
  ...course,
  offerings: [
    first,
    ...(course.offerings ?? []).filter((offering) => offering !== first),
  ],
});

/** The terms a course is given in. Saved courses have had their `term` overwritten with a number. */
export const termsOf = (course: Course): MasterProgramTerm[] =>
  MASTER_PROGRAM_TERMS.filter((term) =>
    course.offerings
      ? course.offerings.some((offering) => offering.term === term)
      : [course.term].flat().map(String).includes(`${term}`)
  );

/**
 * The times a course is given in a term. Nearly always one; TEAE01, TSBK38 and NBID86 are given twice.
 * Each comes as the course itself with that time first, which is the one the plan, the figure and the checks read.
 */
export function occasionsIn<C extends Course>(
  course: C,
  term: MasterProgramTerm
): C[] {
  const inTerm =
    course.offerings?.filter((offering) => offering.term === term) ?? [];
  return inTerm.length > 1
    ? inTerm.map((offering) => withFirst(course, offering))
    : [course];
}

/** Today's facts about a saved course, at the time the student chose if it is given more than once in the term. */
export function todaysCourse(
  saved: Course,
  term: MasterProgramTerm,
  catalogue: ReadonlyMap<string, Course>
): Course | undefined {
  const today = catalogue.get(saved.id);
  if (!today) {
    return;
  }
  const chosen = timeKey(saved, term);
  return (
    occasionsIn(today, term).find((one) => timeKey(one, term) === chosen) ??
    today
  );
}

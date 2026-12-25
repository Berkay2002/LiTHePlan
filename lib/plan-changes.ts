import { timeKey, termsOf, todaysCourse } from "@/lib/course-occasions";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import type { Course } from "@/types/course";
import type { StudentProfile } from "@/types/profile";

/** What the university has changed about a course since the student saved it. */
export interface PlanChange {
  courseId: string;
  credits?: { from: number; to: number };
  level?: { from: Course["level"]; to: Course["level"] };
  term: MasterProgramTerm;
  /** The course as it was saved and as it is now, when it has moved in the timetable. */
  time?: { from: Course; to: Course };
}

/** Compares the plan as it was saved with today's catalogue. Courses that are gone are a `PlanIssue` instead. */
export function findPlanChanges(
  saved: StudentProfile,
  catalogue: ReadonlyMap<string, Course>
): PlanChange[] {
  return MASTER_PROGRAM_TERMS.flatMap((term) =>
    saved.terms[term].flatMap((course) => {
      const today = todaysCourse(course, term, catalogue);
      if (!today) {
        return [];
      }
      const change: PlanChange = { courseId: course.id, term };
      if (course.credits !== today.credits) {
        change.credits = { from: course.credits, to: today.credits };
      }
      if (course.level !== today.level) {
        change.level = { from: course.level, to: today.level };
      }
      // Not given in this term any more is told as an issue of its own.
      if (
        termsOf(today).includes(term) &&
        timeKey(course, term) !== timeKey(today, term)
      ) {
        change.time = { from: course, to: today };
      }
      return change.credits || change.level || change.time ? [change] : [];
    })
  );
}

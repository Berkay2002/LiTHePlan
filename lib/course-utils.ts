import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import type { Course } from "@/types/course";

/**
 * Check if a course is available in multiple terms
 */
export function isMultiTermCourse(course: Course): boolean {
  return Array.isArray(course.term) && course.term.length > 1;
}

/**
 * Get available terms for a course
 */
export function getAvailableTerms(course: Course): MasterProgramTerm[] {
  const terms = Array.isArray(course.term) ? course.term : [course.term];

  return terms
    .map((term) => Number.parseInt(term, 10))
    .filter((term): term is MasterProgramTerm =>
      MASTER_PROGRAM_TERMS.includes(term as MasterProgramTerm)
    );
}

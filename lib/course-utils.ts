import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import type { Course, Offering } from "@/types/course";

/**
 * Utility functions for course-related styling and formatting
 */

/**
 * Get the appropriate color classes for course level badges
 */
export function getLevelColor(level: string): string {
  return level === "avancerad nivå"
    ? "bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary"
    : "bg-chart-2/10 text-chart-2 dark:bg-chart-2/20 dark:text-chart-2";
}

/**
 * Get the appropriate color classes for campus badges
 */
export function getCampusColor(campus: string): string {
  switch (campus) {
    case "Linköping":
      return "bg-accent/10 text-accent dark:bg-accent/20 dark:text-accent";
    case "Norrköping":
      return "bg-chart-4/10 text-chart-4 dark:bg-chart-4/20 dark:text-chart-4";
    case "Distans":
      return "bg-muted/50 text-muted-foreground dark:bg-muted dark:text-muted-foreground";
    default:
      return "bg-muted/50 text-muted-foreground dark:bg-muted dark:text-muted-foreground";
  }
}

/**
 * Format study pace for display
 */
export function formatPace(pace: string): string {
  switch (pace) {
    case "50%":
      return "Half-time";
    case "100%":
      return "Full-time";
    default:
      return pace;
  }
}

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

/**
 * Check if a course is available in a specific term
 */
export function isCourseAvailableInTerm(
  course: Course,
  term: MasterProgramTerm
): boolean {
  if (Array.isArray(course.term)) {
    return course.term.includes(term.toString());
  }
  return Number.parseInt(course.term, 10) === term;
}

/**
 * Format block(s) for display
 */
export function formatBlocks(blocks: string[]): string {
  if (!blocks || blocks.length === 0) {
    return "N/A";
  }
  if (blocks.length === 1) {
    return blocks[0];
  }
  return blocks.join(", ");
}

/** "P1 B4 + P2 B1" for one occasion; a period without a timetable module is just "P1". */
export function formatOffering({ periods }: Offering): string {
  return Object.entries(periods)
    .map(([period, blocks]) =>
      blocks.length > 0 ? `P${period} B${blocks.join("/")}` : `P${period}`
    )
    .join(" + ");
}

/** When a course is given, and per term only when the terms differ. Old saved plans have no offerings. */
export function formatSchedule(course: Course): string {
  if (!course.offerings?.length) {
    return `P${course.period.join(", ")} • B${formatBlocks(course.block)}`;
  }

  const termsBySchedule = new Map<string, Set<number>>();
  for (const offering of course.offerings) {
    const schedule = formatOffering(offering);
    termsBySchedule.set(
      schedule,
      (termsBySchedule.get(schedule) ?? new Set()).add(offering.term)
    );
  }

  const schedules = [...termsBySchedule];
  const sameInEveryTerm = schedules.every(
    ([, terms]) => terms.size === course.term.length
  );
  return schedules
    .map(([schedule, terms]) =>
      sameInEveryTerm ? schedule : `T${[...terms].join(", ")}: ${schedule}`
    )
    .join(sameInEveryTerm ? " or " : " / ");
}

export async function fetchRelatedCourses(
  courseId: string,
  limit = 6
): Promise<Course[]> {
  try {
    const response = await fetch(
      `/api/courses/${courseId}/related?limit=${limit}`
    );
    if (!response.ok) {
      console.error(`Failed to fetch related courses: ${response.statusText}`);
      return [];
    }
    const result = await response.json();
    // API returns structured response: {success, data: {courses: [...]}}
    return result.data?.courses || [];
  } catch (error) {
    console.error("Error fetching related courses:", error);
    return [];
  }
}

/** Courses in the same programmes or subject. Same scoring as the database function it replaces. */
export function getRelatedCourses(
  course: Course,
  allCourses: Course[],
  limit = 6
): Course[] {
  const score = (other: Course) => {
    const sharedPrograms = other.programs.filter((program) =>
      course.programs.includes(program)
    ).length;
    const sameSubject =
      Boolean(course.huvudomrade) && other.huvudomrade === course.huvudomrade;
    if (sharedPrograms === 0 && !sameSubject) {
      return 0;
    }
    return (
      sharedPrograms * 10 +
      (sameSubject ? 15 : 0) +
      (other.level === course.level ? 5 : 2) +
      (other.campus === course.campus ? 1 : 0)
    );
  };

  return allCourses
    .filter((other) => other.id !== course.id)
    .map((other) => ({ course: other, score: score(other) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.course.id.localeCompare(b.course.id))
    .slice(0, limit)
    .map((item) => item.course);
}

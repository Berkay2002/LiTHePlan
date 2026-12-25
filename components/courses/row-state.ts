import { joinWords } from "@/components/plan/places";
import { doCoursesConflict } from "@/lib/course-conflict-utils";
import { describeCampus } from "@/lib/course-words";
import { findFits, type PlanIssue } from "@/lib/plan-checks";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import type { Course, ListedCourse } from "@/types/course";
import type { StudentProfile } from "@/types/profile";

export interface RowState {
  /** Codes in the plan that use one of its blocks, as words. */
  clashesWith: string;
  /** The course at the time the plan has it, when it is planned: a few are given twice in a term. */
  drawn: Course;
  /** Codes in the plan that can't be in the same degree. */
  excludedBy: string;
  inTerm: MasterProgramTerm | null;
  /** The term the row draws and speaks of. */
  term: MasterProgramTerm;
}

/** Where a course is given, when that isn't Linköping: ", Norrköping", ", at a distance". */
export function describeElsewhere(course: Course, campus?: string): string {
  if (campus === "Distans") {
    return describeCampus(course) === "Distance"
      ? ", at a distance"
      : ", at a workplace";
  }
  return campus && campus !== "Linköping" ? `, ${campus}` : "";
}

const codes = (ids: Iterable<string>) => joinWords([...new Set(ids)]);

/** How a course stands to the plan: the term asked for, else the first one where it fits. */
export function findRowState(
  course: ListedCourse,
  plan: StudentProfile | null,
  issues: PlanIssue[],
  wantedTerm: MasterProgramTerm | null
): RowState {
  const first = course.offerings[0].term;
  if (!plan) {
    return {
      clashesWith: "",
      drawn: course,
      excludedBy: "",
      inTerm: null,
      term: wantedTerm ?? first,
    };
  }
  const excludedBy = codes(
    MASTER_PROGRAM_TERMS.flatMap((term) => plan.terms[term])
      .filter(
        (other) => other.id !== course.id && doCoursesConflict(course, other)
      )
      .map(({ id }) => id)
  );
  const inTerm =
    MASTER_PROGRAM_TERMS.find((term) =>
      plan.terms[term].some(({ id }) => id === course.id)
    ) ?? null;
  const drawn =
    (inTerm && plan.terms[inTerm].find(({ id }) => id === course.id)) || course;

  if (inTerm) {
    const rivals = issues.flatMap((issue) =>
      issue.type === "clash" && issue.courseIds.includes(course.id)
        ? issue.courseIds.filter((id) => id !== course.id)
        : []
    );
    return {
      clashesWith: codes(rivals),
      drawn,
      excludedBy,
      inTerm,
      term: inTerm,
    };
  }
  const fits = findFits(plan, course);
  const fit =
    fits.find(({ term }) => term === wantedTerm) ??
    fits.find(({ clashesWith }) => clashesWith.length === 0) ??
    fits[0];
  return {
    clashesWith: codes(fit?.clashesWith ?? []),
    drawn,
    excludedBy,
    inTerm,
    term: fit?.term ?? first,
  };
}

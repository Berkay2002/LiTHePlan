import { doCoursesConflict } from "@/lib/course-conflict-utils";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import {
  getPeriodScheduleConflicts,
  STUDY_PERIODS,
  type StudyBlock,
  type StudyPeriod,
} from "@/lib/term-plan-schedule";
import type { Course } from "@/types/course";
import type { StudentProfile } from "@/types/profile";

/** Something in a plan that the student has to look at. */
export type PlanIssue =
  | { courseIds: [string, string]; type: "excluded" }
  | {
      blocks: StudyBlock[];
      courseIds: [string, string];
      period: StudyPeriod;
      term: MasterProgramTerm;
      type: "clash";
    }
  | {
      courseId: string;
      givenIn: MasterProgramTerm[];
      /** Listed for the other autumn term: likely possible, but worth asking about. */
      otherAutumn: boolean;
      term: MasterProgramTerm;
      type: "not-given";
    }
  | { courseId: string; term: MasterProgramTerm; type: "not-in-catalogue" };

const findClashes = (
  courses: Course[],
  term: MasterProgramTerm
): PlanIssue[] => {
  const issues: PlanIssue[] = [];
  for (const period of STUDY_PERIODS) {
    for (const [index, first] of courses.entries()) {
      for (const second of courses.slice(index + 1)) {
        const clash = getPeriodScheduleConflicts(
          [first, second],
          period,
          term
        ).get(first.id);
        if (clash) {
          issues.push({
            blocks: clash.conflictDetails.blockConflicts,
            courseIds: [first.id, second.id],
            period,
            term,
            type: "clash",
          });
        }
      }
    }
  }
  return issues;
};

export function findPlanIssues(
  plan: StudentProfile,
  catalogue: ReadonlyMap<string, Course>
): PlanIssue[] {
  const issues: PlanIssue[] = [];
  const everyCourse = MASTER_PROGRAM_TERMS.flatMap((term) => plan.terms[term]);

  for (const [index, first] of everyCourse.entries()) {
    for (const second of everyCourse.slice(index + 1)) {
      if (doCoursesConflict(first, second)) {
        issues.push({ courseIds: [first.id, second.id], type: "excluded" });
      }
    }
  }

  for (const term of MASTER_PROGRAM_TERMS) {
    issues.push(...findClashes(plan.terms[term], term));
    for (const { id } of plan.terms[term]) {
      const known = catalogue.get(id);
      if (!known) {
        issues.push({ courseId: id, term, type: "not-in-catalogue" });
        continue;
      }
      const givenIn = MASTER_PROGRAM_TERMS.filter((value) =>
        known.term.includes(`${value}`)
      );
      if (!givenIn.includes(term)) {
        issues.push({
          courseId: id,
          givenIn,
          otherAutumn: givenIn.some((value) => Math.abs(value - term) === 2),
          term,
          type: "not-given",
        });
      }
    }
  }

  return issues;
}

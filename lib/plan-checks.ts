import { doCoursesConflict } from "@/lib/course-conflict-utils";
import { occasionsIn, termsOf } from "@/lib/course-occasions";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import {
  getCourseBlocksForPeriod,
  STUDY_BLOCKS,
  STUDY_PERIODS,
  type StudyBlock,
  type StudyPeriod,
} from "@/lib/term-plan-schedule";
import type { Course } from "@/types/course";
import type { StudentProfile } from "@/types/profile";

/** Courses that want the same time, with every place where they do. */
export interface ClashIssue {
  courseIds: string[];
  places: { block: StudyBlock; period: StudyPeriod }[];
  term: MasterProgramTerm;
  type: "clash";
}

/** Something in a plan that the student has to look at. */
export type PlanIssue =
  | { courseIds: [string, string]; type: "excluded" }
  | ClashIssue
  | {
      courseId: string;
      givenIn: MasterProgramTerm[];
      /** Listed for the other autumn term: likely possible, but worth asking about. */
      otherAutumn: boolean;
      term: MasterProgramTerm;
      type: "not-given";
    }
  | { courseId: string; term: MasterProgramTerm; type: "not-in-catalogue" };

const mayBeReadTogether = (first: Course, second: Course) =>
  first.coordinatedWith?.includes(second.id) ||
  second.coordinatedWith?.includes(first.id);

/** The courses among these that can't share a place: those with a rival the university hasn't coordinated them with. */
export const findRivals = (inPlace: Course[]): Course[] =>
  inPlace.filter((course) =>
    inPlace.some(
      (other) => other.id !== course.id && !mayBeReadTogether(course, other)
    )
  );

const findClashes = (
  courses: Course[],
  term: MasterProgramTerm
): ClashIssue[] => {
  const issues = new Map<string, ClashIssue>();
  for (const period of STUDY_PERIODS) {
    for (const block of STUDY_BLOCKS) {
      const courseIds = findRivals(
        courses.filter((course) =>
          getCourseBlocksForPeriod(course, period, term).includes(block)
        )
      ).map(({ id }) => id);
      if (courseIds.length > 0) {
        const key = courseIds.join();
        const issue = issues.get(key) ?? {
          courseIds,
          places: [],
          term,
          type: "clash",
        };
        issue.places.push({ block, period });
        issues.set(key, issue);
      }
    }
  }
  return [...issues.values()];
};

export function findPlanIssues(
  plan: StudentProfile,
  /** Null while the course list is on its way: what needs no list is checked all the same. */
  catalogue: ReadonlyMap<string, Course> | null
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
      const known = catalogue?.get(id);
      if (!catalogue) {
        continue;
      }
      if (!known) {
        issues.push({ courseId: id, term, type: "not-in-catalogue" });
        continue;
      }
      const givenIn = termsOf(known);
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

/** What happens if this course is put in one of the terms it is given in. */
export interface CourseFit {
  /** Courses in the plan that already use one of its blocks. */
  clashesWith: string[];
  term: MasterProgramTerm;
}

/** Every time the course is given in a term, with what stands in the way in the plan. The time it already has comes along. */
export const findOccasions = <C extends Course>(
  plan: StudentProfile,
  course: C,
  term: MasterProgramTerm
): { clashesWith: string[]; course: C }[] => {
  const others = plan.terms[term].filter(({ id }) => id !== course.id);
  return occasionsIn(course, term).map((occasion) => ({
    clashesWith: others
      .filter((other) => findClashes([occasion, other], term).length > 0)
      .map(({ id }) => id),
    course: occasion,
  }));
};

export function findFits(plan: StudentProfile, course: Course): CourseFit[] {
  return termsOf(course).map((term) => {
    const [best] = findOccasions(plan, course, term).sort(
      (a, b) => a.clashesWith.length - b.clashesWith.length
    );
    return { clashesWith: best.clashesWith, term };
  });
}

/** A move that ends a clash: the course, at the time it would get, and the term. */
export interface WayOut {
  course: Course;
  term: MasterProgramTerm;
}

/** For each clashing course, the first other time it is given that is free in the plan. */
export function findWaysOut(plan: StudentProfile, issue: ClashIssue): WayOut[] {
  return issue.courseIds.flatMap((id) => {
    const course = plan.terms[issue.term].find((one) => one.id === id);
    if (!course) {
      return [];
    }
    for (const term of termsOf(course)) {
      const free = findOccasions(plan, course, term).find(
        ({ clashesWith }) => clashesWith.length === 0
      );
      if (free) {
        return [{ course: free.course, term }];
      }
    }
    return [];
  });
}

/** True when the course has a free place in some term and nothing in the plan excludes it. */
export function fitsPlan(plan: StudentProfile, course: Course): boolean {
  return (
    findFits(plan, course).some(
      ({ clashesWith }) => clashesWith.length === 0
    ) &&
    !MASTER_PROGRAM_TERMS.some((term) =>
      plan.terms[term].some((other) => doCoursesConflict(course, other))
    )
  );
}

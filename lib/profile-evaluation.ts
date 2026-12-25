import { findLeftOut } from "@/lib/plan-exclusions";
import {
  MASTER_PROGRAM_MIN_ADVANCED_CREDITS,
  MASTER_PROGRAM_TARGET_CREDITS,
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
  PROGRAM_FOCUS_TARGET_CREDITS,
} from "@/lib/profile-constants";
import type { Course } from "@/types/course";
import type { StudentProfile } from "@/types/profile";

export interface ProfileTermEvaluation {
  advancedCredits: number;
  courseCount: number;
  term: MasterProgramTerm;
  totalCredits: number;
}

export interface ProfileProgramCredit {
  credits: number;
  percentage: number;
  program: string;
}

export interface AreaCredits {
  area: string;
  credits: number;
}

export interface ProfileEvaluation {
  /** Advanced credits per huvudområde, most first. A course with two huvudområden counts in both. */
  advancedByArea: AreaCredits[];
  advancedCredits: number;
  advancedPercentage: number;
  basicCredits: number;
  completionPercentage: number;
  errors: string[];
  isComplete: boolean;
  isValid: boolean;
  /** Left out of every sum, because a course they can't count together with is in it. */
  leftOut: string[];
  meetsAdvancedRequirement: boolean;
  metadata: StudentProfile["metadata"];
  remainingCredits: number;
  termEvaluations: ProfileTermEvaluation[];
  topPrograms: ProfileProgramCredit[];
  totalCourses: number;
  totalCredits: number;
  /** Voluntary courses: in the plan, but the degree doesn't count them. */
  uncountedCourses: string[];
  warnings: string[];
}

const getCourseTerms = (course: Course): string[] => {
  if (Array.isArray(course.term)) {
    return course.term.map(String);
  }

  return [String(course.term)];
};

const getAreas = (course: Course): string[] =>
  course.huvudomraden ??
  course.huvudomrade
    ?.split(",")
    .map((area) => area.trim())
    .filter(Boolean) ??
  [];

/** "V" is voluntary: the syllabuses say such courses may not be counted in the degree. */
export const countsInDegree = (course: Course): boolean =>
  !(
    course.inProgrammes &&
    course.inProgrammes.length > 0 &&
    course.inProgrammes.every(({ ecv }) => ecv === "V")
  );

const getPercentage = (credits: number, targetCredits: number): number => {
  if (targetCredits <= 0) {
    return 0;
  }

  return Math.min((credits / targetCredits) * 100, 100);
};

const getProfileTermCourses = (
  profile: StudentProfile,
  term: MasterProgramTerm
): Course[] | null => {
  const terms = profile.terms as Partial<Record<MasterProgramTerm, unknown>>;
  const termCourses = terms[term];

  return Array.isArray(termCourses) ? termCourses : null;
};

const addCredits = (
  sums: Map<string, number>,
  names: Iterable<string>,
  credits: number
) => {
  for (const name of names) {
    sums.set(name, (sums.get(name) ?? 0) + credits);
  }
};

export function evaluateProfile(profile: StudentProfile): ProfileEvaluation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const courseIds = new Set<string>();
  const programCredits = new Map<string, number>();
  const areaCredits = new Map<string, number>();
  const termEvaluations: ProfileTermEvaluation[] = [];
  const everyCourse = MASTER_PROGRAM_TERMS.flatMap(
    (term) => getProfileTermCourses(profile, term) ?? []
  );
  const uncountedCourses = everyCourse
    .filter((course) => !countsInDegree(course))
    .map(({ id }) => id);
  const leftOut = findLeftOut(everyCourse.filter(countsInDegree));
  const notInSums = new Set([...uncountedCourses, ...leftOut]);

  let totalCredits = 0;
  let advancedCredits = 0;
  let totalCourses = 0;

  for (const term of MASTER_PROGRAM_TERMS) {
    const termCourses = getProfileTermCourses(profile, term);

    if (!termCourses) {
      errors.push(`Term ${term} courses must be an array`);
      termEvaluations.push({
        advancedCredits: 0,
        courseCount: 0,
        term,
        totalCredits: 0,
      });
      continue;
    }

    let termTotalCredits = 0;
    let termAdvancedCredits = 0;

    for (const course of termCourses) {
      if (courseIds.has(course.id)) {
        // It can only be taken once, so its credits count once too.
        errors.push(`Duplicate course found: ${course.id} (${course.name})`);
        continue;
      }
      courseIds.add(course.id);

      const courseTerms = getCourseTerms(course);
      if (!courseTerms.includes(term.toString())) {
        errors.push(
          `Course ${course.id} term (${courseTerms.join(", ")}) doesn't include profile term (${term})`
        );
      }

      totalCourses += 1;
      if (notInSums.has(course.id)) {
        continue;
      }

      totalCredits += course.credits;
      termTotalCredits += course.credits;

      if (course.level === "avancerad nivå") {
        advancedCredits += course.credits;
        termAdvancedCredits += course.credits;
        addCredits(areaCredits, new Set(getAreas(course)), course.credits);
        addCredits(
          programCredits,
          [...course.programs, ...(course.orientations ?? [])],
          course.credits
        );
      }
    }

    termEvaluations.push({
      advancedCredits: termAdvancedCredits,
      courseCount: termCourses.length,
      term,
      totalCredits: termTotalCredits,
    });
  }

  if (advancedCredits < MASTER_PROGRAM_MIN_ADVANCED_CREDITS) {
    warnings.push(
      `Advanced credits (${advancedCredits}hp) is below the ${MASTER_PROGRAM_MIN_ADVANCED_CREDITS}hp needed`
    );
  }

  if (totalCredits < MASTER_PROGRAM_TARGET_CREDITS) {
    warnings.push(
      `Total credits (${totalCredits}hp) is below the ${MASTER_PROGRAM_TARGET_CREDITS}hp needed`
    );
  }

  const topPrograms = [...programCredits.entries()]
    .sort(([, firstCredits], [, secondCredits]) => secondCredits - firstCredits)
    .map(([program, credits]) => ({
      credits,
      percentage: getPercentage(credits, PROGRAM_FOCUS_TARGET_CREDITS),
      program,
    }));
  const isValid = errors.length === 0;

  return {
    advancedByArea: [...areaCredits]
      .map(([area, credits]) => ({ area, credits }))
      .sort((a, b) => b.credits - a.credits || a.area.localeCompare(b.area)),
    advancedCredits,
    advancedPercentage: getPercentage(
      advancedCredits,
      MASTER_PROGRAM_MIN_ADVANCED_CREDITS
    ),
    basicCredits: totalCredits - advancedCredits,
    completionPercentage: getPercentage(
      totalCredits,
      MASTER_PROGRAM_TARGET_CREDITS
    ),
    errors,
    isComplete: totalCredits >= MASTER_PROGRAM_TARGET_CREDITS,
    isValid,
    leftOut: [...leftOut],
    meetsAdvancedRequirement:
      advancedCredits >= MASTER_PROGRAM_MIN_ADVANCED_CREDITS,
    metadata: {
      advanced_credits: advancedCredits,
      is_valid: isValid,
      total_credits: totalCredits,
    },
    remainingCredits: Math.max(0, MASTER_PROGRAM_TARGET_CREDITS - totalCredits),
    termEvaluations,
    topPrograms,
    totalCourses,
    totalCredits,
    uncountedCourses: [...new Set(uncountedCourses)],
    warnings,
  };
}

export function createProfileMetadata(
  profile: StudentProfile
): StudentProfile["metadata"] {
  const evaluation = evaluateProfile(profile);

  return {
    advanced_credits: evaluation.advancedCredits,
    is_valid: evaluation.isValid,
    total_credits: evaluation.totalCredits,
  };
}

export function withEvaluatedProfileMetadata(
  profile: StudentProfile
): StudentProfile {
  return {
    ...profile,
    metadata: createProfileMetadata(profile),
  };
}

export const creditsIn = (
  { termEvaluations }: ProfileEvaluation,
  term: MasterProgramTerm
): number =>
  termEvaluations.find((value) => value.term === term)?.totalCredits ?? 0;

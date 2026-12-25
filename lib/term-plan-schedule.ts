import type { Course } from "@/types/course";

export const STUDY_PERIODS = [1, 2] as const;
export const STUDY_BLOCKS = [1, 2, 3, 4] as const;

export type StudyPeriod = (typeof STUDY_PERIODS)[number];
export type StudyBlock = (typeof STUDY_BLOCKS)[number];

type RuntimeScheduleValue = readonly string[] | string | number | null;

export type SchedulableCourse = Omit<Course, "block" | "period"> & {
  block: RuntimeScheduleValue;
  period: RuntimeScheduleValue;
};

export interface ScheduleConflictInfo {
  conflictDetails: {
    blockConflicts: StudyBlock[];
    conflictingCourses: string[];
  };
  conflictType: "block" | "time";
  courseId: string;
}

export interface BlockOccupancy<TCourse extends SchedulableCourse = Course> {
  block: StudyBlock;
  conflict: boolean;
  courseCount: number;
  courses: Array<{ course: TCourse; isHalfPace: boolean }>;
}

export interface TermPlanPeriodSchedule<
  TCourse extends SchedulableCourse = Course,
> {
  blockOccupancy: BlockOccupancy<TCourse>[];
  conflictBlocks: StudyBlock[];
  conflicts: Map<string, ScheduleConflictInfo>;
  courses: TCourse[];
  credits: number;
  period: StudyPeriod;
}

export interface TermPlanSchedule<TCourse extends SchedulableCourse = Course> {
  periods: Record<StudyPeriod, TermPlanPeriodSchedule<TCourse>>;
  totalCredits: number;
}

const isStudyBlock = (value: number): value is StudyBlock =>
  STUDY_BLOCKS.includes(value as StudyBlock);

const normalizeScheduleValues = (value: RuntimeScheduleValue): string[] => {
  if (value === null) {
    return [];
  }

  if (Array.isArray(value)) {
    return value.map(String);
  }

  return [String(value)];
};

const parseStudyBlock = (value: string): StudyBlock | null => {
  const parsed = Number.parseInt(value, 10);
  return isStudyBlock(parsed) ? parsed : null;
};

/** The course's own offering for a term; undefined for plans saved before courses carried offerings. */
const findOffering = (course: SchedulableCourse, term?: number) =>
  course.offerings?.find((offering) => offering.term === term) ??
  // Terms 7 and 9 are both autumns: a course listed for one is assumed to have the same time in the other.
  course.offerings?.find(
    (offering) => term !== undefined && Math.abs(offering.term - term) === 2
  );

export const courseAppearsInPeriod = (
  course: SchedulableCourse,
  period: StudyPeriod,
  term?: number
): boolean => {
  const offering = findOffering(course, term);
  if (offering) {
    return offering.periods[period] !== undefined;
  }
  return isSavedInPeriod(course, period);
};

const isSavedInPeriod = (
  course: SchedulableCourse,
  period: StudyPeriod
): boolean =>
  normalizeScheduleValues(course.period).includes(String(period)) ||
  course.pace === "50%";

export const getCourseBlocksForPeriod = (
  course: SchedulableCourse,
  period: StudyPeriod,
  term?: number
): StudyBlock[] => {
  const offering = findOffering(course, term);
  if (offering) {
    return (offering.periods[period] ?? []).filter(isStudyBlock);
  }
  if (!isSavedInPeriod(course, period)) {
    return [];
  }

  let blockValues = normalizeScheduleValues(course.block);

  if (course.pace === "50%" && blockValues.length > 1) {
    // One value per period
    blockValues = blockValues.slice(period - 1, period);
  }

  return (
    blockValues
      // "2/4" ("2+4" in old saved plans) takes both modules
      .flatMap((block) => block.split(/[/+]/))
      .map((block) => parseStudyBlock(block))
      .filter((block): block is StudyBlock => block !== null)
  );
};

export const getCoursesForPeriod = <TCourse extends SchedulableCourse>(
  courses: readonly TCourse[],
  period: StudyPeriod,
  term?: number
): TCourse[] =>
  courses.filter((course) => courseAppearsInPeriod(course, period, term));

/** A course that runs through both periods counts half of its credits in each. */
export const getPeriodCredits = (
  courses: readonly SchedulableCourse[],
  term?: number
): number =>
  courses.reduce((sum, course) => {
    const runsThroughBoth = STUDY_PERIODS.every((period) =>
      courseAppearsInPeriod(course, period, term)
    );
    return sum + (runsThroughBoth ? course.credits / 2 : course.credits);
  }, 0);

export const getBlockOccupancy = <TCourse extends SchedulableCourse>(
  courses: readonly TCourse[],
  period: StudyPeriod,
  term?: number
): BlockOccupancy<TCourse>[] => {
  const occupancy = new Map<
    StudyBlock,
    Array<{ course: TCourse; isHalfPace: boolean }>
  >(STUDY_BLOCKS.map((block) => [block, []]));

  for (const course of courses) {
    for (const block of getCourseBlocksForPeriod(course, period, term)) {
      occupancy.get(block)?.push({
        course,
        isHalfPace: course.pace === "50%",
      });
    }
  }

  return STUDY_BLOCKS.map((block) => {
    const blockCourses = occupancy.get(block) ?? [];
    return {
      block,
      conflict: blockCourses.length > 1,
      courseCount: blockCourses.length,
      courses: blockCourses,
    };
  });
};

export const getPeriodScheduleConflicts = <TCourse extends SchedulableCourse>(
  courses: readonly TCourse[],
  period: StudyPeriod,
  term?: number
): Map<string, ScheduleConflictInfo> => {
  const conflicts = new Map<string, ScheduleConflictInfo>();
  const periodCourses = getCoursesForPeriod(courses, period, term);

  for (const course of periodCourses) {
    const courseBlocks = getCourseBlocksForPeriod(course, period, term);
    const blockConflicts = new Set<StudyBlock>();
    const conflictingCourses = new Set<string>();

    for (const otherCourse of periodCourses) {
      if (otherCourse.id === course.id) {
        continue;
      }

      const otherBlocks = getCourseBlocksForPeriod(otherCourse, period, term);
      for (const block of courseBlocks) {
        if (otherBlocks.includes(block)) {
          blockConflicts.add(block);
          conflictingCourses.add(otherCourse.id);
        }
      }
    }

    if (blockConflicts.size > 0) {
      conflicts.set(course.id, {
        conflictDetails: {
          blockConflicts: Array.from(blockConflicts),
          conflictingCourses: Array.from(conflictingCourses),
        },
        conflictType: "block",
        courseId: course.id,
      });
    }
  }

  return conflicts;
};

export const createTermPlanSchedule = <TCourse extends SchedulableCourse>(
  courses: readonly TCourse[],
  term?: number
): TermPlanSchedule<TCourse> => {
  const periods = Object.fromEntries(
    STUDY_PERIODS.map((period) => {
      const periodCourses = getCoursesForPeriod(courses, period, term);
      const blockOccupancy = getBlockOccupancy(periodCourses, period, term);

      return [
        period,
        {
          blockOccupancy,
          conflictBlocks: blockOccupancy
            .filter((block) => block.conflict)
            .map((block) => block.block),
          conflicts: getPeriodScheduleConflicts(periodCourses, period, term),
          courses: periodCourses,
          credits: getPeriodCredits(periodCourses, term),
          period,
        },
      ];
    })
  ) as Record<StudyPeriod, TermPlanPeriodSchedule<TCourse>>;

  return {
    periods,
    totalCredits: courses.reduce((sum, course) => sum + course.credits, 0),
  };
};

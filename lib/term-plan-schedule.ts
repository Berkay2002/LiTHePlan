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

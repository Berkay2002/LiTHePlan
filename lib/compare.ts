import { doCoursesConflict } from "@/lib/course-conflict-utils";
import { timeKey } from "@/lib/course-occasions";
import { listWays, type Way } from "@/lib/course-page";
import { findRivals } from "@/lib/plan-checks";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import {
  getCourseBlocksForPeriod,
  STUDY_PERIODS,
} from "@/lib/term-plan-schedule";
import { toExamination } from "@/scripts/catalogue/examination";
import type { Course, ExamModule, StudyTerm } from "@/types/course";

/** More than four can't be told apart by eye. */
export const MOST_COMPARED = 4;

/** "/compare/TDDE01-TBMI26": the address holds the whole comparison, in the order given. The first four count. */
export const compareHref = (ids: string[]): string =>
  `/compare/${[...new Set(ids.map((id) => id.toUpperCase()))].slice(0, MOST_COMPARED).join("-")}`;

export interface ComparedCodes {
  /** What to compare, each once and in capitals. */
  codes: string[];
  /** Codes that stood more than once. */
  repeated: string[];
  /** More than there is room for. */
  tooMany: string[];
}

/** Longer than this is nobody's link. */
const MAX_LENGTH = 200;

/** Reads the codes of an address written by `compareHref`, or by hand. */
export function readCompared(segment: string): ComparedCodes {
  const all = segment
    .slice(0, MAX_LENGTH)
    .toUpperCase()
    .split(/[^\p{L}\d]+/u)
    .filter(Boolean);
  const codes = [...new Set(all)];
  return {
    codes: codes.slice(0, MOST_COMPARED),
    repeated: codes.filter(
      (code) => all.indexOf(code) !== all.lastIndexOf(code)
    ),
    tooMany: codes.slice(MOST_COMPARED),
  };
}

type Pair = [string, string];

/** One time for each course, and what stands in the way of all of them at once. */
export interface Together<C extends Course> {
  /** Pairs that take each other's time where they stand now. */
  clashes: Pair[];
  /** Pairs that can't both count in one degree, wherever they stand. */
  excluded: Pair[];
  /** The time chosen for each course, in the order of the courses. */
  ways: Way<C>[];
}

const isClash = <C extends Course>(a: Way<C>, b: Way<C>) =>
  a.term === b.term &&
  findRivals([a.course, b.course]).length > 0 &&
  STUDY_PERIODS.some((period) =>
    getCourseBlocksForPeriod(a.course, period, a.term).some((block) =>
      getCourseBlocksForPeriod(b.course, period, b.term).includes(block)
    )
  );

const pairsOf = <T>(items: T[]): [T, T][] =>
  items.flatMap((one, index) =>
    items.slice(index + 1).map((other): [T, T] => [one, other])
  );

export const findClashingPairs = <C extends Course>(ways: Way<C>[]): Pair[] =>
  pairsOf(ways)
    .filter(([a, b]) => isClash(a, b))
    .map(([a, b]) => [a.course.id, b.course.id]);

/** Every way to give each course one of its times. Four courses with three terms each are 81. */
const combine = <T>(choices: T[][]): T[][] =>
  choices.reduce<T[][]>(
    (all, next) => all.flatMap((some) => next.map((one) => [...some, one])),
    [[]]
  );

/**
 * The first times, in the order of the year, at which the courses clash the least.
 * `wanted` says where a course should rather stand, when that costs no clash: where the plan already has it.
 */
export function placeTogether<C extends Course>(
  courses: C[],
  wanted: (way: Way<C>) => boolean = () => false
): Together<C> {
  const [best] = combine(courses.map((course) => listWays(course)))
    .map((ways) => ({
      clashes: findClashingPairs(ways),
      unwanted: ways.filter((way) => !wanted(way)).length,
      ways,
    }))
    .sort(
      (a, b) => a.clashes.length - b.clashes.length || a.unwanted - b.unwanted
    );
  return {
    clashes: best.clashes,
    excluded: pairsOf(courses)
      .filter(([a, b]) => doCoursesConflict(a, b))
      .map(([a, b]) => [a.id, b.id]),
    ways: best.ways,
  };
}

export const isPossible = ({ clashes, excluded }: Together<Course>) =>
  clashes.length + excluded.length === 0;

/** When they can't all be taken: the largest groups that can. Empty when no two of them can. */
export function findLargestGroups<C extends Course>(courses: C[]): C[][] {
  for (let size = courses.length - 1; size > 1; size--) {
    const groups = combine(courses.map(() => [true, false]))
      .map((isIn) => courses.filter((_, index) => isIn[index]))
      .filter(
        (group) => group.length === size && isPossible(placeTogether(group))
      );
    if (groups.length > 0) {
      return groups;
    }
  }
  return [];
}

/**
 * The terms each course can stand in, in any mix, without a clash. Null when it matters which one stands where:
 * then only the times in `ways` may be promised.
 */
export function findFreeTerms<C extends Course>({
  ways,
}: Together<C>): StudyTerm[][] | null {
  const choices = ways.map(({ course }) => listWays(course));
  return combine(choices).every((mix) => findClashingPairs(mix).length === 0)
    ? choices.map((all) => [...new Set(all.map(({ term }) => term))])
    : null;
}

/** Terms in which the same courses stand at the same times, drawn once. */
export interface TermPart<C extends Course> {
  courses: C[];
  terms: StudyTerm[];
}

const foldTerms = <C extends Course>(
  laid: { term: StudyTerm; ways: Way<C>[] }[]
): TermPart<C>[] => {
  const parts = new Map<string, TermPart<C>>();
  for (const { term, ways } of laid) {
    const courses = ways.map(({ course }) => course);
    const key = courses
      .map((course) => `${course.id} ${timeKey(course, term)}`)
      .join();
    const same = parts.get(key);
    if (same) {
      same.terms.push(term);
    } else {
      parts.set(key, { courses, terms: [term] });
    }
  }
  return [...parts.values()];
};

/**
 * The courses laid over each other term by term, at the times the answer means: `ways` of `placeTogether`.
 * When all can be taken, `answer` holds no clash, and `against` the terms where they can't stand all at once.
 */
export function drawTerms<C extends Course>(
  courses: C[]
): { against: TermPart<C>[]; answer: TermPart<C>[] } {
  const together = placeTogether(courses);
  const laid = MASTER_PROGRAM_TERMS.map((term) => {
    const choices = courses.flatMap((course) => {
      const here = listWays(course).filter((way) => way.term === term);
      const chosen = here.filter(({ offering }) =>
        together.ways.some((way) => way.offering === offering)
      );
      return here.length > 0 ? [chosen.length > 0 ? chosen : here] : [];
    });
    const [ways] = combine(choices).sort(
      (a, b) => findClashingPairs(a).length - findClashingPairs(b).length
    );
    return { term, ways };
  }).filter(({ ways }) => ways.length > 0);

  if (!isPossible(together)) {
    return { against: [], answer: foldTerms(laid) };
  }
  const isAgainst = ({ ways }: (typeof laid)[number]) =>
    findClashingPairs(ways).length > 0;
  // When it matters which one stands where, only the terms in `ways` are promised, so only those are drawn
  const isFree = findFreeTerms(together) !== null;
  return {
    against: foldTerms(laid.filter(isAgainst)),
    answer: foldTerms(
      laid
        .map((part) =>
          isFree
            ? part
            : {
                ...part,
                ways: together.ways.filter(({ term }) => term === part.term),
              }
        )
        .filter(({ ways }) => ways.length > 0)
    ),
  };
}

export interface Split {
  /** What holds for all of them. */
  common: string[];
  /** What holds for some, with their codes. */
  some: { ids: string[]; value: string }[];
}

/** Sorts facts into what is the same for all and what tells the courses apart. */
export function splitFacts<C extends { id: string }>(
  courses: C[],
  valuesOf: (course: C) => string[]
): Split {
  const byValue = new Map<string, string[]>();
  for (const course of courses) {
    for (const value of new Set(valuesOf(course))) {
      byValue.set(value, [...(byValue.get(value) ?? []), course.id]);
    }
  }
  const all = [...byValue].map(([value, ids]) => ({ ids, value }));
  return {
    common: all
      .filter(({ ids }) => ids.length === courses.length)
      .map(({ value }) => value),
    some: all.filter(({ ids }) => ids.length < courses.length),
  };
}

export interface ExamPart {
  credits: number;
  kind: string;
}

const KIND_ORDER = ["TEN", "MUN", "LAB", "PROJ", "UPG", "SEM"];

/** The parts of an examination by kind, the written exam first: six hand-ins are one part of 3 hp. */
export function groupExams(modules: ExamModule[]): ExamPart[] {
  const credits = new Map<string, number>();
  for (const one of modules) {
    const [kind = "UPG"] = toExamination([one]);
    credits.set(kind, (credits.get(kind) ?? 0) + one.credits);
  }
  return KIND_ORDER.filter((kind) => (credits.get(kind) ?? 0) > 0).map(
    (kind) => ({ credits: credits.get(kind) ?? 0, kind })
  );
}

/** Whether the university itself counts a written exam. It can give 0 hp, and then `groupExams` has no part for it. */
export const hasWrittenExam = (modules: ExamModule[]): boolean =>
  toExamination(modules).includes("TEN");

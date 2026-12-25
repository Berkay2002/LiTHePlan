import { EMPTY_QUERY, findCourses } from "@/lib/course-query";
import { findFits, findRivals, fitsPlan } from "@/lib/plan-checks";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import {
  courseAppearsInPeriod,
  getCourseBlocksForPeriod,
  STUDY_BLOCKS,
  STUDY_PERIODS,
  type StudyBlock,
  type StudyPeriod,
} from "@/lib/term-plan-schedule";
import type { Course, ListedCourse } from "@/types/course";
import type { StudentProfile } from "@/types/profile";

/** One of the 24 places in a plan. */
export interface Place {
  block: StudyBlock;
  period: StudyPeriod;
  term: MasterProgramTerm;
}

export const placeKey = ({ block, period, term }: Place) =>
  `${term}-${period}-${block}`;

export interface Piece {
  block: StudyBlock;
  course: Course;
  /** 2 when it runs through both periods in the same block. */
  span: 1 | 2;
  startsIn: StudyPeriod;
}

export interface TermLayout {
  /** Two or more courses in one place. `together`: the university has coordinated them, so they don't clash. */
  clashes: {
    block: StudyBlock;
    courses: Course[];
    period: StudyPeriod;
    together: boolean;
  }[];
  gaps: { block: StudyBlock; period: StudyPeriod }[];
  pieces: Piece[];
  /** Courses that change block between the periods. */
  steps: { course: Course; from: StudyBlock; to: StudyBlock }[];
  /** Given in this term, but without a timetable block. */
  unplaced: Course[];
}

export function layoutTerm(
  courses: Course[],
  term: MasterProgramTerm
): TermLayout {
  const blocksOf = new Map(
    courses.map((course) => [
      course.id,
      {
        1: getCourseBlocksForPeriod(course, 1, term),
        2: getCourseBlocksForPeriod(course, 2, term),
      },
    ])
  );
  const inPlace = (period: StudyPeriod, block: StudyBlock) =>
    courses.filter(
      (course) =>
        courseAppearsInPeriod(course, period, term) &&
        blocksOf.get(course.id)?.[period].includes(block)
    );

  const layout: TermLayout = {
    clashes: [],
    gaps: [],
    pieces: [],
    steps: [],
    unplaced: [],
  };
  const drawn = new Set<string>();

  for (const block of STUDY_BLOCKS) {
    const both = [inPlace(1, block), inPlace(2, block)] as const;
    const runsThrough =
      both[0].length === 1 && both[1].length === 1 && both[0][0] === both[1][0];
    for (const period of STUDY_PERIODS) {
      const here = both[period - 1];
      if (here.length === 0) {
        layout.gaps.push({ block, period });
      } else if (here.length > 1) {
        layout.clashes.push({
          block,
          courses: here,
          period,
          together: findRivals(here).length === 0,
        });
        for (const { id } of here) {
          drawn.add(id);
        }
      } else if (!(runsThrough && period === 2)) {
        layout.pieces.push({
          block,
          course: here[0],
          span: runsThrough ? 2 : 1,
          startsIn: period,
        });
        drawn.add(here[0].id);
      }
    }
  }

  layout.pieces.sort((a, b) => a.startsIn - b.startsIn || a.block - b.block);

  for (const course of courses) {
    const blocks = blocksOf.get(course.id);
    if (!drawn.has(course.id)) {
      layout.unplaced.push(course);
    } else if (
      blocks?.[1].length === 1 &&
      blocks[2].length === 1 &&
      blocks[1][0] !== blocks[2][0]
    ) {
      layout.steps.push({ course, from: blocks[1][0], to: blocks[2][0] });
    }
  }

  return layout;
}

export interface PeriodPiece {
  blocks: StudyBlock[];
  course: Course;
  /** It runs through both periods, or on into the next term: half of its credits are here. */
  isHalf: boolean;
}

/** One period as a list: courses in block order, those that clash side by side, and the blocks nobody uses. */
export function listPeriod(
  courses: Course[],
  term: MasterProgramTerm,
  period: StudyPeriod
): { groups: PeriodPiece[][]; open: StudyBlock[] } {
  const pieces = courses
    .filter((course) => courseAppearsInPeriod(course, period, term))
    .map((course) => ({
      blocks: getCourseBlocksForPeriod(course, period, term),
      course,
      isHalf: isHalfHere(course, term),
    }))
    .sort((a, b) => (a.blocks[0] ?? 9) - (b.blocks[0] ?? 9));

  const groups: PeriodPiece[][] = [];
  for (const piece of pieces) {
    const clashing = groups.filter((group) =>
      group.some(
        (other) =>
          other.blocks.some((block) => piece.blocks.includes(block)) &&
          findRivals([other.course, piece.course]).length > 0
      )
    );
    const [first, ...rest] = clashing;
    if (first) {
      first.push(...rest.flat(), piece);
      for (const group of rest) {
        groups.splice(groups.indexOf(group), 1);
      }
    } else {
      groups.push([piece]);
    }
  }
  return {
    groups,
    open: STUDY_BLOCKS.filter(
      (block) => !pieces.some(({ blocks }) => blocks.includes(block))
    ),
  };
}

const findContinuation = (course: Course, term: MasterProgramTerm) =>
  course.offerings?.find((offering) => offering.term === term)?.continues;

export const isHalfHere = (course: Course, term: MasterProgramTerm): boolean =>
  STUDY_PERIODS.every((period) =>
    courseAppearsInPeriod(course, period, term)
  ) || findContinuation(course, term) !== undefined;

/** Courses of the term before that go on into this one (only NBID72 does). */
export const findContinuing = (
  before: Course[],
  term: MasterProgramTerm
): { course: Course; periods: StudyPeriod[] }[] =>
  before.flatMap((course) => {
    const next = findContinuation(course, (term - 1) as MasterProgramTerm);
    return next?.term === term
      ? [
          {
            course,
            periods: STUDY_PERIODS.filter((period) => next.periods[period]),
          },
        ]
      : [];
  });

/** "6 hp", or "3 of 6 hp" where only half of the course is. */
export const describeCredits = (course: Course, isHalf: boolean): string =>
  isHalf
    ? `${course.credits / 2} of ${course.credits} hp`
    : `${course.credits} hp`;

/** For every course: the terms it can be read in without a clash or an exclusion. */
export function findFreeTerms(
  plan: StudentProfile,
  courses: Iterable<ListedCourse>
): Map<string, MasterProgramTerm[]> {
  const free = new Map<string, MasterProgramTerm[]>();
  for (const course of courses) {
    if (fitsPlan(plan, course)) {
      free.set(
        course.id,
        findFits(plan, course)
          .filter(({ clashesWith }) => clashesWith.length === 0)
          .map(({ term }) => term)
      );
    }
  }
  return free;
}

/** How many of a programme's courses could fill each place: what the list shows when the place is pressed. */
export function countPerPlace(
  courses: readonly ListedCourse[],
  programme: string | null,
  freeTerms: ReadonlyMap<string, MasterProgramTerm[]>,
  planned: ReadonlySet<string>
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const term of MASTER_PROGRAM_TERMS) {
    for (const period of STUDY_PERIODS) {
      for (const block of STUDY_BLOCKS) {
        const found = findCourses(courses, {
          ...EMPTY_QUERY,
          block,
          period,
          programme,
          term,
        });
        counts.set(
          placeKey({ block, period, term }),
          found.filter(
            ({ id }) => !planned.has(id) && freeTerms.get(id)?.includes(term)
          ).length
        );
      }
    }
  }
  return counts;
}

const list = (blocks: number[]) =>
  blocks.length > 1 ? `blocks ${joinWords(blocks)}` : `block ${blocks[0]}`;

/** "period 1, block 4, then period 2, block 1" */
export function describeTime(course: Course, term: MasterProgramTerm): string {
  const first = getCourseBlocksForPeriod(course, 1, term);
  const second = getCourseBlocksForPeriod(course, 2, term);
  const inFirst = courseAppearsInPeriod(course, 1, term);
  const inSecond = courseAppearsInPeriod(course, 2, term);
  const one = (period: StudyPeriod, blocks: StudyBlock[]) =>
    `period ${period}, ${blocks.length > 0 ? list(blocks) : "no set block"}`;

  if (inFirst && inSecond) {
    return first.join() === second.join()
      ? `both periods, ${first.length > 0 ? list(first) : "no set block"}`
      : `${one(1, first)}, then ${one(2, second)}`;
  }
  return inFirst ? one(1, first) : one(2, second);
}

/** "a", "a and b", "a, b and c" */
export const joinWords = (words: (number | string)[]): string =>
  words.length > 1
    ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`
    : `${words[0] ?? ""}`;

/** "period 1, block 2", or "block 2 in both periods" */
export function describePlaces(
  places: readonly { block: StudyBlock; period: StudyPeriod }[]
): string {
  const [first, second] = STUDY_PERIODS.map((period) =>
    places.filter((place) => place.period === period).map(({ block }) => block)
  );
  if (first.length > 0 && first.join() === second.join()) {
    return `${list(first)} in both periods`;
  }
  return joinWords(
    [first, second].flatMap((blocks, index) =>
      blocks.length > 0 ? [`period ${index + 1}, ${list(blocks)}`] : []
    )
  );
}

export const capitalise = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

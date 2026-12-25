import { EMPTY_QUERY, findCourses } from "@/lib/course-query";
import { findFits, fitsPlan } from "@/lib/plan-checks";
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
  /** Not the first piece of its course in this term. */
  isContinued: boolean;
  /** 2 when it runs through both periods in the same block. */
  span: 1 | 2;
  startsIn: StudyPeriod;
}

export interface TermLayout {
  /** Two or more courses in one place. */
  clashes: { block: StudyBlock; courses: Course[]; period: StudyPeriod }[];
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
        layout.clashes.push({ block, courses: here, period });
        for (const { id } of here) {
          drawn.add(id);
        }
      } else if (!(runsThrough && period === 2)) {
        layout.pieces.push({
          block,
          course: here[0],
          isContinued: false,
          span: runsThrough ? 2 : 1,
          startsIn: period,
        });
        drawn.add(here[0].id);
      }
    }
  }

  layout.pieces.sort((a, b) => a.startsIn - b.startsIn || a.block - b.block);
  const named = new Set<string>();
  for (const piece of layout.pieces) {
    piece.isContinued = named.has(piece.course.id);
    named.add(piece.course.id);
  }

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
  blocks.length > 1
    ? `blocks ${blocks.slice(0, -1).join(", ")} and ${blocks.at(-1)}`
    : `block ${blocks[0]}`;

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

export const capitalise = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

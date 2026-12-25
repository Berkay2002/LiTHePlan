import { type NamedSpecialisation, sayName } from "@/lib/course-page";
import { findOccasions } from "@/lib/occasions";
import { STUDY_BLOCKS } from "@/lib/term-plan-schedule";
import type { Course, Offering, StudyTerm } from "@/types/course";

/** A course at one of its times in a programme's plan: only what the programme page draws and says. */
export interface PlannedCourse {
  id: string;
  isAdvanced: boolean;
  /** Given twice in the term, at different times: this is one of them. */
  isOneOfTwo: boolean;
  name: string;
  /** What it is there, as C, C/E, E or V, by specialisation. "" stands for the whole programme. */
  parts: Record<string, string>;
  periods: Offering["periods"];
  term: StudyTerm;
}

/** Everything in a programme's plan, once for each term and time it is given there. */
export const listPlanned = (
  courses: readonly Course[],
  programme: string
): PlannedCourse[] =>
  courses.flatMap((course) => {
    const places = (course.inProgrammes ?? []).filter(
      ({ code }) => code === programme
    );
    return [...new Set(places.map(({ term }) => term))].flatMap((term) => {
      const occasions = findOccasions(course, term, programme);
      return occasions.map(({ periods }) => ({
        id: course.id,
        isAdvanced: course.level === "avancerad nivå",
        isOneOfTwo: occasions.length > 1,
        name: course.name,
        parts: Object.fromEntries(
          places
            .filter((place) => place.term === term)
            .map(({ ecv, specialisation }) => [specialisation ?? "", ecv])
        ),
        periods,
        term,
      }));
    });
  });

export const countCourses = (courses: readonly PlannedCourse[]) =>
  new Set(courses.map(({ id }) => id)).size;

/** Compulsory for everybody, or in one of the chosen specialisations. */
export const isMust = (
  { parts }: PlannedCourse,
  chosen: readonly string[] = []
) => parts[""] === "C" || chosen.some((code) => parts[code] === "C");

/** Those of the chosen specialisations, and those everybody must take. All of them when none is chosen. */
export const isFor = (course: PlannedCourse, chosen: readonly string[]) =>
  chosen.length === 0 ||
  chosen.some((code) => code in course.parts) ||
  course.parts[""] === "C";

export interface ScheduleRow {
  /** The block, or null for courses that take three or four of them at once. */
  block: number | null;
  /** Through both periods in this block. */
  both: PlannedCourse[];
  first: PlannedCourse[];
  second: PlannedCourse[];
}

const isAllDay = ({ periods }: PlannedCourse) =>
  Object.values(periods).some((blocks) => blocks.length > 2);

type Order = (a: PlannedCourse, b: PlannedCourse) => number;

const byCode: Order = (a, b) =>
  Number(isMust(b)) - Number(isMust(a)) || a.id.localeCompare(b.id);

const byLevel: Order = (a, b) =>
  Number(isMust(b)) - Number(isMust(a)) ||
  Number(b.isAdvanced) - Number(a.isAdvanced) ||
  a.id.localeCompare(b.id);

const toRow = (
  block: number | null,
  courses: PlannedCourse[],
  order: Order,
  isIn: (blocks: number[] | undefined) => boolean
): ScheduleRow => {
  const row: ScheduleRow = { block, both: [], first: [], second: [] };
  for (const course of [...courses].sort(order)) {
    const [first, second] = [isIn(course.periods[1]), isIn(course.periods[2])];
    if (first && second) {
      row.both.push(course);
    } else if (first) {
      row.first.push(course);
    } else if (second) {
      row.second.push(course);
    }
  }
  return row;
};

/** What stands at each time of a term. A course that changes block stands in both of its places. */
export const layTerm = (
  courses: PlannedCourse[],
  order: Order = byLevel
): ScheduleRow[] =>
  STUDY_BLOCKS.map((block) =>
    toRow(block, courses, order, (blocks) => blocks?.includes(block) ?? false)
  );

/** The same as names to read: a course that takes the whole day is named once, not in every block. */
export const listTerm = (
  courses: PlannedCourse[]
): { loose: PlannedCourse[]; rows: ScheduleRow[] } => {
  const allDay = courses.filter(isAllDay);
  return {
    loose: courses.filter(({ periods }) =>
      Object.values(periods).every((blocks) => blocks.length === 0)
    ),
    rows: [
      toRow(null, allDay, byCode, (blocks) => (blocks?.length ?? 0) > 0),
      ...layTerm(
        courses.filter((course) => !isAllDay(course)),
        byCode
      ),
    ].filter(
      ({ both, first, second }) => both.length + first.length + second.length
    ),
  };
};

const inWords = (blocks: number[]) =>
  `block${blocks.length > 1 ? "s" : ""} ${blocks.join(" and ")}`;

/** The rest of a course's time, seen from one of its places: "then block 1 in period 2". */
export function restOfTime(
  { isOneOfTwo, periods }: PlannedCourse,
  period: 1 | 2,
  block: number | null
): string {
  const here = (periods[period] ?? []).filter((one) => one !== block);
  const other = period === 1 ? 2 : 1;
  const there = periods[other] ?? [];
  if (block === null) {
    return "";
  }
  return [
    here.length > 0 ? `and ${inWords(here)}` : "",
    there.length > 0 && !there.includes(block)
      ? `${other === 2 ? "then" : "after"} ${inWords(there)} in period ${other}`
      : "",
    isOneOfTwo ? "given twice this term" : "",
  ]
    .filter(Boolean)
    .join(", ");
}

/** Who must take it, when that isn't everybody: "compulsory in Secure Systems". */
export function specialPart(
  { parts }: PlannedCourse,
  specialisations: readonly NamedSpecialisation[]
): string {
  if (parts[""] === "C") {
    return "compulsory";
  }
  const names = specialisations
    .filter(({ code }) => parts[code] === "C")
    .map(sayName);
  if (names.length > 0) {
    return names.length === specialisations.length && names.length > 1
      ? "compulsory in every specialisation"
      : `compulsory in ${names.length > 2 ? `${names.length} specialisations` : names.join(" and ")}`;
  }
  if (parts[""] === "C/E") {
    return "one of a group you choose from";
  }
  return Object.values(parts).every((ecv) => ecv === "V")
    ? "doesn’t count in the degree"
    : "";
}

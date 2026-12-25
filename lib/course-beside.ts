import {
  type CourseQuery,
  findCourses,
  forProgramme,
} from "@/lib/course-query";
import type { ListedCourse } from "@/types/course";

/** How many courses a search finds for somebody without a programme, and for the programmes where it's another number. */
export interface Counts {
  anyone: number;
  programmes: Record<string, number>;
}

export const countFor = (
  { anyone, programmes }: Counts,
  programme: string | null
) => programmes[programme ?? ""] ?? anyone;

/**
 * Counts what the planner will list. It has each course at the times of the visitor's own programme, also when it
 * shows the courses of all of them, so one search gives a master's student another number than an engineer.
 */
export function createCounter(courses: ListedCourse[], codes: string[]) {
  const listOf = (programme: string | null) =>
    courses.map((course) => forProgramme(course, programme));
  const forAnyone = listOf(null);
  const lists = codes.map((code) => [code, listOf(code)] as const);
  // The same few places come back on every course's page
  const known = new Map<
    string,
    { anyone: string[]; own: [string, string[]][] }
  >();
  const search = (query: CourseQuery) => {
    const key = JSON.stringify(query);
    const idsIn = (list: ListedCourse[]) =>
      findCourses(list, query).map(({ id }) => id);
    const found = known.get(key) ?? {
      anyone: idsIn(forAnyone),
      own: lists.map(([code, list]) => [code, idsIn(list)]),
    };
    known.set(key, found);
    return found;
  };
  /** `named` stands beside the number already, and isn't counted. */
  return (query: CourseQuery, named?: string): Counts => {
    const { anyone: ids, own } = search(query);
    const count = (list: string[]) => list.filter((id) => id !== named).length;
    const anyone = count(ids);
    return {
      anyone,
      programmes: Object.fromEntries(
        own
          .map(([code, list]) => [code, count(list)] as const)
          .filter(([, number]) => number !== anyone)
      ),
    };
  };
}

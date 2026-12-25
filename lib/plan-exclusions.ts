import { doCoursesConflict } from "@/lib/course-conflict-utils";
import type { Course } from "@/types/course";

/**
 * Of courses that can't count together, those the sums leave out. What gives most is counted: a course that stands in
 * the way of two others gives way to them, then more credits win, then avancerad nivå, then the one taken first.
 * shortcut: takes one course at a time, which finds the most credits in groups as small as today's (at most four
 * courses that exclude each other); try every choice if a group ever gets much larger.
 */
export function findLeftOut(courses: Course[]): Set<string> {
  const rivals = new Map(
    courses.map((course) => [
      course,
      courses.filter(
        (other) => other.id !== course.id && doCoursesConflict(course, other)
      ),
    ])
  );
  const inOrder = courses
    .filter((course) => rivals.get(course)?.length)
    .sort(
      (a, b) =>
        (rivals.get(a)?.length ?? 0) - (rivals.get(b)?.length ?? 0) ||
        b.credits - a.credits ||
        Number(b.level === "avancerad nivå") -
          Number(a.level === "avancerad nivå")
    );
  const counted = new Set<Course>();
  for (const course of inOrder) {
    if (!rivals.get(course)?.some((other) => counted.has(other))) {
      counted.add(course);
    }
  }
  return new Set(
    inOrder.filter((course) => !counted.has(course)).map(({ id }) => id)
  );
}

type Pair = readonly [string, string];

/** The site's words for two courses in one plan that can't count together, for a line beside a sum. */
export const sayOnlyOne = ([first, second]: Pair): string =>
  `only one of ${first} and ${second} counts`;

/** The same as sentences, with the one that is in the sums. */
export function describeExclusion(pair: Pair, leftOut: string[]): string {
  const [counted, ...others] = pair.filter((id) => !leftOut.includes(id));
  const words = sayOnlyOne(pair);
  const inSums =
    counted && others.length === 0 ? ` The sums here count ${counted}.` : "";
  return `${words[0].toUpperCase()}${words.slice(1)} in a degree.${inSums}`;
}

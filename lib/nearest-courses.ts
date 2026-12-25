import { EMPTY_QUERY, findCourses } from "@/lib/course-query";
import type { ListedCourse } from "@/types/course";

/** Letters, digits and perhaps a last letter, also half finished or with a space or dash in it. */
const CODE_LIKE = /[a-zåäö]{2,5}[\s_-]?[\da-z]{1,4}$/i;
const MAX_CHANGES = 2;

/** How many letters have to be changed, added, removed or swapped with their neighbour to get from one to the other. */
export function countChanges(from: string, to: string): number {
  let beforeLast: number[] = [];
  let last = Array.from({ length: to.length + 1 }, (_, index) => index);
  for (let i = 1; i <= from.length; i++) {
    const row = [i];
    for (let j = 1; j <= to.length; j++) {
      const same = from[i - 1] === to[j - 1];
      row[j] = Math.min(
        row[j - 1] + 1,
        last[j] + 1,
        last[j - 1] + (same ? 0 : 1)
      );
      if (from[i - 1] === to[j - 2] && from[i - 2] === to[j - 1]) {
        row[j] = Math.min(row[j], beforeLast[j - 2] + 1);
      }
    }
    beforeLast = last;
    last = row;
  }
  return last[to.length];
}

const readable = (path: string) => {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
};

/** What the end of an address that leads nowhere was probably looking for: a mistyped code, or a course's name. */
export function nearestCourses(
  path: string,
  courses: Iterable<ListedCourse>,
  max = 3
): ListedCourse[] {
  const end = readable(path).split("/").filter(Boolean).at(-1) ?? "";
  if (end.length < 3) {
    return [];
  }
  const all = [...courses];
  const found = findCourses(all, {
    ...EMPTY_QUERY,
    text: end.replace(/[-_+.]/g, " "),
  });
  if (found.length > 0 || !CODE_LIKE.test(end)) {
    return found.slice(0, max);
  }
  const code = end.replace(/[\s_-]/g, "").toUpperCase();
  return all
    .map((course) => ({ changes: countChanges(code, course.id), course }))
    .filter(({ changes }) => changes <= MAX_CHANGES)
    .sort(
      (a, b) => a.changes - b.changes || a.course.id.localeCompare(b.course.id)
    )
    .slice(0, max)
    .map(({ course }) => course);
}

import { catalogue } from "@/lib/catalogue";
import { courseDetails } from "@/lib/course-details";
import {
  type CourseText,
  countTerms,
  sharedTerms,
  termsOf,
} from "@/lib/course-terms";
import type { CatalogueCourse } from "@/types/course";

const textOf = ({ content, id, name }: CatalogueCourse): CourseText => ({
  content,
  id,
  name,
  outcomes: courseDetails(id).outcomes,
});

/** Learnt from all courses once per server, when somebody first compares. */
let counts: ReturnType<typeof countTerms> | undefined;

/** Enough to tell two courses apart, and still read at a glance. */
const MOST = { own: 6, shared: 12 };

const plain = (word: string) => word.toLowerCase().replace(/s\b/g, "");

export interface SharedContent {
  /** What only one of them speaks of, in the order of the courses. */
  own: { id: string; words: string[] }[];
  /** Words more than one of them uses, by the courses that do: the most courses first. */
  shared: { ids: string[]; words: string[] }[];
}

/** What the courses' own texts have in common, and what only one of them speaks of. */
export function findSharedContent(courses: CatalogueCourse[]): SharedContent {
  counts ??= countTerms(catalogue.courses.map(textOf));
  const known = counts;
  const found = new Map<string, { ids: Set<string>; word: string }>();
  for (const [index, one] of courses.entries()) {
    for (const other of courses.slice(index + 1)) {
      for (const word of sharedTerms(textOf(one), textOf(other), known)) {
        const here = found.get(plain(word)) ?? { ids: new Set(), word };
        here.ids.add(one.id).add(other.id);
        found.set(plain(word), here);
      }
    }
  }
  const groups = new Map<string, { ids: string[]; words: string[] }>();
  for (const { ids: all, word } of found.values()) {
    const ids = courses.map(({ id }) => id).filter((id) => all.has(id));
    const group = groups.get(ids.join()) ?? { ids, words: [] };
    group.words.push(word);
    groups.set(ids.join(), group);
  }
  const isShared = (word: string) =>
    [...found.keys()].some(
      (key) =>
        ` ${plain(word)} `.includes(` ${key} `) ||
        ` ${key} `.includes(` ${plain(word)} `)
    );
  return {
    own: courses.map((course) => ({
      id: course.id,
      words: termsOf(textOf(course), known)
        .filter((word) => !isShared(word))
        .slice(0, MOST.own),
    })),
    shared: [...groups.values()]
      .map(({ ids, words }) => ({ ids, words: words.slice(0, MOST.shared) }))
      .sort((a, b) => b.ids.length - a.ids.length),
  };
}

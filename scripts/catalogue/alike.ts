import type { CourseDetails } from "@/lib/course-details";
import {
  type CourseText,
  countTerms,
  sharedTerms,
  weighTerms,
} from "@/lib/course-terms";

type Alike = CourseDetails["alike"];
export type AlikeText = CourseText & { excludes: string[] };

const MOST = 6;
const WORDS = 6;
/** How close is close, by what is shared: several topics, one of several words, one word. Set by reading 40 courses. */
const CLOSE = { several: 0.12, phrase: 0.15, word: 0.25 };
/** A text of a few lines would be "close" to everything that has its one word. */
const SHORT_TEXT = 15;

const bar = ([first, ...more]: string[]) => {
  if (more.length > 0) {
    return CLOSE.several;
  }
  return first?.includes(" ") ? CLOSE.phrase : CLOSE.word;
};

/** For each course the ones closest in content, by the rare words their names, contents and outcomes share. */
export function findAlike(courses: AlikeText[]): Map<string, Alike> {
  const counts = countTerms(courses);
  const weighed = courses.map((course) => {
    const weights = weighTerms(course, counts);
    return {
      course,
      length: Math.max(SHORT_TEXT, Math.hypot(...weights.values())),
      weights,
    };
  });
  return new Map(
    weighed.map((one) => [
      one.course.id,
      weighed
        .filter(
          ({ course }) =>
            course !== one.course &&
            !course.excludes.includes(one.course.id) &&
            !one.course.excludes.includes(course.id)
        )
        .map((other) => {
          let sum = 0;
          for (const [term, weight] of one.weights) {
            sum += weight * (other.weights.get(term) ?? 0);
          }
          return { other, score: sum / (one.length * other.length) };
        })
        .filter(({ score }) => score >= CLOSE.several)
        .sort((a, b) => b.score - a.score)
        .map(({ other, score }) => ({
          id: other.course.id,
          score,
          words: sharedTerms(one.course, other.course, counts),
        }))
        .filter(({ score, words }) => words.length > 0 && score >= bar(words))
        .slice(0, MOST)
        .map(({ id, words }) => ({ id, words: words.slice(0, WORDS) })),
    ])
  );
}

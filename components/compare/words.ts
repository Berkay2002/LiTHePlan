import { joinWords } from "@/components/plan/places";
import type { NameTerm } from "@/components/shared-plan/words";
import {
  findFreeTerms,
  findLargestGroups,
  isPossible,
  placeTogether,
  type Together,
} from "@/lib/compare";
import { forProgramme } from "@/lib/course-query";
import { kindOf, termNumber } from "@/lib/term-names";
import type { Course, ListedCourse, StudyTerm } from "@/types/course";

/** For CSS: two courses stand beside each other even on a phone. */
export const isPair = (courses: unknown[]) =>
  courses.length === 2 ? "" : undefined;

const NUMBERS = ["", "one", "two", "three", "four"];

/** Without a programme: the terms engineers have, unless all of the courses are for master's students only. */
export const guessProgramme = (courses: ListedCourse[]) =>
  courses.every(({ inProgrammes }) =>
    inProgrammes.every(({ code }) => kindOf(code) === "master")
  )
    ? "6M"
    : "6C";

/** The courses as this student can take them, and the student's own name for a term. */
export function forStudent(
  courses: ListedCourse[],
  programme: string | null
): { courses: ListedCourse[]; nameTerm: NameTerm } {
  const code = programme ?? guessProgramme(courses);
  return {
    courses: courses.map((course) => forProgramme(course, code)),
    nameTerm: (term) => termNumber(term, kindOf(code)),
  };
}

/** "TDDE01 and TDDD04 in term 7 or 9, TBMI26 in term 8" */
function describeTerms(
  courses: Course[],
  terms: StudyTerm[][],
  nameTerm: NameTerm
): string {
  const together = new Map<string, string[]>();
  for (const [index, { id }] of courses.entries()) {
    const when = `in term ${joinWords(terms[index].map(nameTerm), "or")}`;
    together.set(when, [...(together.get(when) ?? []), id]);
  }
  if (together.size === 1 && courses.length > 1) {
    const [when] = together.keys();
    return `${courses.length === 2 ? "both" : "all"} ${when}`;
  }
  return [...together]
    .map(([when, ids]) => `${joinWords(ids)} ${when}`)
    .join(", ");
}

/** Two courses that are given at the same time in the same two terms can swap places. */
const describeEither = (
  { ways }: Together<Course>,
  nameTerm: NameTerm
): string | null => {
  const [first, second] = ways.map(({ course }) =>
    [...new Set((course.offerings ?? []).map(({ term }) => term))].sort()
  );
  return ways.length === 2 &&
    first.length === 2 &&
    first.join() === second.join()
    ? `one in term ${nameTerm(first[0])}, the other in term ${nameTerm(first[1])}`
    : null;
};

const termInDegree: NameTerm = (term) => term;

/** Without a programme the answer is an engineer's. A master's student is told when theirs is another. */
export function describeForMasters(
  all: ListedCourse[],
  programme: string | null
): string {
  if (programme || all.length < 2 || guessProgramme(all) === "6M") {
    return "";
  }
  const answerFor = (code: string) =>
    // Terms by the engineer's number: another name for the same term is no other answer
    describeVerdict(forStudent(all, code).courses, termInDegree);
  const [engineer, master] = [answerFor("6C"), answerFor("6M")];
  if (engineer.title !== master.title) {
    return `That is for engineers. In a master’s programme: ${master.title.toLowerCase()} ${master.how}.`;
  }
  return engineer.how === master.how ? "" : "Those are an engineer’s terms.";
}

export interface Verdict {
  /** The rest of the sentence. */
  how: string;
  /** What stands in the way, a sentence each. */
  reasons: string[];
  /** The answer in two or three words. */
  title: string;
}

/** Can they all be taken, and when? */
export function describeVerdict(
  courses: ListedCourse[],
  nameTerm: NameTerm
): Verdict {
  const together = placeTogether(courses);
  const count = courses.length;
  if (count < 2) {
    return count === 0
      ? { how: "two to four at a time", reasons: [], title: "Compare courses" }
      : {
          how: "with one, two or three others",
          reasons: [],
          title: `Compare ${courses[0].id}`,
        };
  }
  if (isPossible(together)) {
    const free = findFreeTerms(together);
    return {
      how: free
        ? describeTerms(courses, free, nameTerm)
        : (describeEither(together, nameTerm) ??
          describeTerms(
            courses,
            together.ways.map(({ term }) => [term]),
            nameTerm
          )),
      reasons: [],
      title: count === 2 ? "Both fit" : `All ${NUMBERS[count]} fit`,
    };
  }

  const excluded = together.excluded.map(
    (pair) => `${joinWords(pair)} can’t both count in one degree.`
  );
  if (count === 2) {
    return excluded.length > 0
      ? {
          how: "in the same degree, says the university",
          reasons: [],
          title: "Only one counts",
        }
      : { how: "every time they are given", reasons: [], title: "They clash" };
  }

  const groups = findLargestGroups(courses);
  const pairs = courses.flatMap((one, index) =>
    courses.slice(index + 1).flatMap((other) => {
      const pair = [one.id, other.id];
      const isExcluded = together.excluded.some(
        (two) => two.join() === pair.join()
      );
      return !isExcluded && placeTogether([one, other]).clashes.length > 0
        ? [`${joinWords(pair)} clash every time they are given.`]
        : [];
    })
  );
  const reasons = [...excluded, ...pairs];
  if (reasons.length === 0) {
    reasons.push(
      "Two and two they fit, but there aren’t terms enough for all."
    );
  }
  const [first] = groups;
  if (!first) {
    return { how: "of these can be in one plan", reasons, title: "Only one" };
  }
  const leftOut = courses
    .filter(({ id }) =>
      groups.some((group) => !group.some((one) => one.id === id))
    )
    .map(({ id }) => id);
  return {
    how:
      first.length === count - 1
        ? `without ${joinWords(leftOut, "or")}`
        : joinWords(
            groups.map((group) => group.map(({ id }) => id).join(" with ")),
            "or"
          ),
    reasons,
    title: `${first.length === 3 ? "Three" : "Two"} of the ${NUMBERS[count]} fit`,
  };
}

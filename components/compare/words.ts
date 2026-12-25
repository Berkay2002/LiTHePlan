import { joinWords } from "@/components/plan/places";
import type { NameTerm } from "@/components/shared-plan/words";
import {
  findClashingPairs,
  findFreeTerms,
  findLargestGroups,
  isPossible,
  placeTogether,
  type Together,
} from "@/lib/compare";
import { listWays, type Way } from "@/lib/course-page";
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

interface Student {
  /** The courses with every time that any programme's plan has. */
  all: ListedCourse[];
  /** The courses as this student can take them. */
  courses: ListedCourse[];
  /** The student's own name for a term. */
  nameTerm: NameTerm;
}

export function forStudent(
  courses: ListedCourse[],
  programme: string | null
): Student {
  const code = programme ?? guessProgramme(courses);
  return {
    all: courses,
    courses: courses.map((course) => forProgramme(course, programme)),
    nameTerm: (term) => termNumber(term, kindOf(code)),
  };
}

/** "TDDE01 and TDDD04 in term 7 or 9, TBMI26 in term 8" */
function joinSame(courses: Course[], wordsOf: (index: number) => string) {
  const together = new Map<string, string[]>();
  for (const [index, { id }] of courses.entries()) {
    const words = wordsOf(index);
    together.set(words, [...(together.get(words) ?? []), id]);
  }
  return [...together];
}

function describeTerms(
  courses: Course[],
  terms: StudyTerm[][],
  nameTerm: NameTerm
): string {
  const together = joinSame(
    courses,
    (index) => `in term ${joinWords(terms[index].map(nameTerm), "or")}`
  );
  return together.length === 1
    ? together[0][0]
    : // The order of the year, as the terms are drawn
      together
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([when, ids]) => `${joinWords(ids)} ${when}`)
        .join(", ");
}

/** What tells this time from the course's other times in the same term: TSBK38's city, TEAE01's period. */
function tellApart({ course, offering }: Way): string {
  const others = (course.offerings ?? []).filter(
    (other) => other !== offering && other.term === offering.term
  );
  return others.some(({ campus }) => campus !== offering.campus)
    ? `in ${offering.campus}`
    : `in period ${joinWords(Object.keys(offering.periods))}`;
}

/** "if you take TEAE01 in period 1": said only where its other time in the term would clash. */
function describeNeeded({ ways }: Together<Course>): string {
  const needed = ways.filter((way, index) =>
    listWays(way.course).some(
      (other) =>
        other.term === way.term &&
        other.offering !== way.offering &&
        findClashingPairs(ways.with(index, other)).length > 0
    )
  );
  return needed.length > 0
    ? `, if you take ${joinWords(needed.map((way) => `${way.course.id} ${tellApart(way)}`))}`
    : "";
}

/** Fitting is about time only: somebody has to travel between the cities too. */
function describeCities(courses: Course[]): string[] {
  const cities = courses.map(({ offerings = [] }) =>
    [...new Set(offerings.map(({ campus }) => campus))]
      .filter((campus) => campus !== "Distans")
      .sort()
  );
  const isApart = cities.some((here) =>
    cities.some(
      (there) =>
        here.length > 0 &&
        there.length > 0 &&
        !here.some((city) => there.includes(city))
    )
  );
  if (!isApart) {
    return [];
  }
  const parts = joinSame(courses, (index) =>
    cities[index].length > 0 ? `in ${joinWords(cities[index], "or")}` : ""
  ).filter(([city]) => city);
  return [
    `In two cities: ${parts.map(([city, ids]) => `${joinWords(ids)} ${city}`).join(", ")}.`,
  ];
}

const ONLY_MASTERS = "Only master’s programmes’ plans have that.";

/**
 * Courses that clash at every time in this student's plan can still fit at a time that only other programmes' plans
 * have: an engineer may take a course from any engineering programme's plan.
 */
function findWayOut(
  courses: ListedCourse[],
  all: ListedCourse[],
  nameTerm: NameTerm
): { unless: string; whose: string } | null {
  const own = new Set(courses.flatMap(({ offerings }) => offerings));
  const { clashes, ways } = placeTogether(all, ({ offering }) =>
    own.has(offering)
  );
  if (clashes.length > 0) {
    return null;
  }
  const foreign = ways.filter(({ offering }) => !own.has(offering));
  return {
    unless: joinWords(
      foreign.map((way) => {
        const isTwice = courses.some(
          ({ id, offerings }) =>
            id === way.course.id &&
            offerings.some(({ term }) => term === way.term)
        );
        return `${way.course.id} in term ${nameTerm(way.term)}${isTwice ? ` ${tellApart(way)}` : ""}`;
      })
    ),
    whose: foreign.every(({ course, term }) =>
      course.inProgrammes.every(
        (row) => row.term !== term || kindOf(row.code) === "master"
      )
    )
      ? ONLY_MASTERS
      : "Only other programmes’ plans have that.",
  };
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

/** The whole answer in one sentence, without its full stop. */
export const asSentence = ({ how, title }: Verdict): string =>
  `${title}${/^(?:every|in|of|unless|without)\b/.test(how) ? " " : ": "}${how}`;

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
    describeVerdict({ ...forStudent(all, code), nameTerm: termInDegree });
  const [engineer, master] = [answerFor("6C"), answerFor("6M")];
  if (engineer.reasons.some((reason) => reason.includes(ONLY_MASTERS))) {
    return "";
  }
  if (engineer.title !== master.title) {
    const answer = asSentence(master);
    return `That is for engineers. In a master’s programme ${answer[0].toLowerCase()}${answer.slice(1)}.`;
  }
  return engineer.how === master.how ? "" : "Those are an engineer’s terms.";
}

/** "term 7 or 9" never breaks at the end of a line. */
export const keepTerms = (words: string): string =>
  words.replaceAll(/ (?=or \d|\d)/g, "\u00a0");

export interface Verdict {
  /** The rest of the sentence. */
  how: string;
  /** What stands in the way or is worth knowing, a sentence each. */
  reasons: string[];
  /** The answer in two or three words. */
  title: string;
}

/** They can all be taken: when, and what that asks for. */
function describeFit(
  { courses, nameTerm }: Student,
  together: Together<ListedCourse>
): Verdict {
  const { ways } = together;
  const title =
    courses.length === 2 ? "Both fit" : `All ${NUMBERS[courses.length]} fit`;
  const free = findFreeTerms(together);
  if (free) {
    return {
      how: describeTerms(courses, free, nameTerm),
      reasons: describeCities(courses),
      title,
    };
  }
  const terms = ways.map(({ term }) => [term]);
  const isSpread = new Set(terms.flat()).size > 1;
  const apart = courses.length === 2 ? "in different terms" : "in these terms";
  return {
    how:
      (describeEither(together, nameTerm) ??
        describeTerms(courses, terms, nameTerm)) + describeNeeded(together),
    reasons: describeCities(
      ways.map(({ course, offering }) => ({ ...course, offerings: [offering] }))
    ),
    title: isSpread ? `${title}, ${apart}` : title,
  };
}

/** Why three or four can't all be taken, a sentence for each pair. */
function describeObstacles(
  { all, courses, nameTerm }: Student,
  { excluded }: Together<ListedCourse>
): string[] {
  const isExcluded = (ids: string[]) =>
    excluded.some((pair) => pair.join() === ids.join());
  const clashes = courses.flatMap((one, index) =>
    courses.slice(index + 1).flatMap((other, after) => {
      const pair = [one, other];
      const ids = pair.map(({ id }) => id);
      if (isExcluded(ids) || isPossible(placeTogether(pair))) {
        return [];
      }
      const wayOut = findWayOut(
        pair,
        [all[index], all[index + 1 + after]],
        nameTerm
      );
      return `${joinWords(ids)} clash ${wayOut ? `unless you take ${wayOut.unless}. ${wayOut.whose}` : "every time they are given."}`;
    })
  );
  const obstacles = [
    ...excluded.map(
      (pair) => `${joinWords(pair)} can’t both count in one degree.`
    ),
    ...clashes,
  ];
  if (obstacles.length > 0) {
    return obstacles;
  }
  const wayOut = findWayOut(courses, all, nameTerm);
  return [
    wayOut
      ? `Two and two they fit. All ${NUMBERS[courses.length]} do only if you take ${wayOut.unless}. ${wayOut.whose}`
      : "Two and two they fit, but there aren’t terms enough for all.",
  ];
}

/** Can they all be taken, and when? */
export function describeVerdict(student: Student): Verdict {
  const { all, courses, nameTerm } = student;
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
  const together = placeTogether(courses);
  if (isPossible(together)) {
    return describeFit(student, together);
  }
  if (together.excluded.length > 0 && count === 2) {
    return {
      how: "in the same degree, says the university",
      reasons: [],
      title: "Only one counts",
    };
  }
  if (count === 2) {
    const wayOut = findWayOut(courses, all, nameTerm);
    return {
      how: wayOut
        ? `unless you take ${wayOut.unless}`
        : "every time they are given",
      reasons: wayOut ? [wayOut.whose] : [],
      title: "They clash",
    };
  }

  const reasons = describeObstacles(student, together);
  const groups = findLargestGroups(courses);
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

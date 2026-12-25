import { findOccasions, withOccasion } from "@/lib/occasions";
import {
  courseAppearsInPeriod,
  getCourseBlocksForPeriod,
  STUDY_PERIODS,
  type StudyPeriod,
} from "@/lib/term-plan-schedule";
import type {
  Course,
  ListedCourse,
  Programme,
  StudyTerm,
} from "@/types/course";

const join = (items: (number | string)[], word: string) =>
  items.length > 1
    ? `${items.slice(0, -1).join(", ")} ${word} ${items.at(-1)}`
    : `${items[0]}`;

const describeBlocks = (blocks: number[]) =>
  blocks.length > 1 ? `blocks ${join(blocks, "and")}` : `block ${blocks[0]}`;

/** The first occasion of a term only; see `describePlaces` for all of them. */
export const describeOccasion = (course: Course, term: StudyTerm): string => {
  const given = STUDY_PERIODS.filter((period) =>
    courseAppearsInPeriod(course, period, term)
  );
  const blocksIn = (period: StudyPeriod) =>
    getCourseBlocksForPeriod(course, period, term);
  const describe = (when: string, blocks: number[]) =>
    `${when}, ${blocks.length > 0 ? describeBlocks(blocks) : "no set block"}`;

  if (given.length === 2 && blocksIn(1).join() === blocksIn(2).join()) {
    return describe("both periods", blocksIn(1));
  }
  return given
    .map((period) => describe(`period ${period}`, blocksIn(period)))
    .join(", then ");
};

/** When in the term: "period 1, block 4, then period 2, block 1". A course given twice says both times. */
export function describePlaces(
  course: Course,
  term: StudyTerm,
  programme: string | null = null
): string {
  const occasions = findOccasions(course, term, programme);
  return occasions.length > 1
    ? occasions
        .map((occasion) =>
          describeOccasion(withOccasion(course, occasion), term)
        )
        .sort()
        .join(", or ")
    : describeOccasion(course, term);
}

/**
 * The time of a course as a row says it: "Term 7 or 9, period 1, block 2". Where another term has another time,
 * the term shown comes first: "Term 9, period 1, block 2 (other times in term 8)".
 */
export function describeWhen(
  course: ListedCourse,
  shown: StudyTerm,
  nameTerm: (term: StudyTerm) => number,
  programme: string | null = null
): string {
  const terms = [...new Set(course.offerings.map(({ term }) => term))].sort();
  const time = describePlaces(course, shown, programme);
  const same = terms.filter(
    (term) => describePlaces(course, term, programme) === time
  );
  const others = terms.filter((term) => !same.includes(term) && term !== shown);
  // A course can stand in the plan in a term it isn't listed for.
  const own = same.includes(shown) ? same : [shown];
  const rest = others.length > 0 && join(others.map(nameTerm), "and");
  return `Term ${join(own.map(nameTerm), "or")}, ${time}${
    rest ? ` (other times in term ${rest})` : ""
  }`;
}

const PARTS: Record<string, string> = {
  C: "Compulsory",
  "C/E": "One of a group you choose from",
  E: "Elective",
  V: "Voluntary, doesn’t count in the degree",
  // The university left the field empty: that is not the same as not being in the plan
  "": "Compulsory or elective: not stated",
};

/** What the course is in a programme: ["Compulsory in Cybersecurity", "Elective"]. Empty when it isn't in it. */
export function describePart(
  course: ListedCourse,
  programme: Pick<Programme, "code" | "specialisations"> | undefined,
  specialisation: string | null = null
): string[] {
  if (!programme) {
    return [];
  }
  const places = course.inProgrammes.filter(
    ({ code }) => code === programme.code
  );
  const inChosen = places.filter(
    (place) => specialisation && place.specialisation === specialisation
  );
  const nameOf = (code: string | null) =>
    programme.specialisations.find((value) => value.code === code)?.name;

  return Object.keys(PARTS).flatMap((ecv) => {
    const here = (inChosen.length > 0 ? inChosen : places).filter(
      (place) => place.ecv === ecv
    );
    if (here.length === 0) {
      return [];
    }
    const names = new Set(here.map((place) => nameOf(place.specialisation)));
    const isForAll =
      inChosen.length > 0 ||
      names.has(undefined) ||
      (ecv === "E" && places.every((place) => place.ecv));
    return isForAll
      ? [PARTS[ecv]]
      : [`${PARTS[ecv]} in ${join([...names].map(String), "and")}`];
  });
}

/** The one part worth a line in a list: what must be taken, and what doesn't count. */
export const findWeightyPart = (parts: string[]) =>
  parts.find((part) => part === PARTS.C || part === PARTS.V);

export const EXAMS: Record<string, string> = {
  LAB: "Laboratory work",
  MUN: "Oral exam",
  PROJ: "Project",
  SEM: "Seminars",
  TEN: "Written exam",
  UPG: "Assignments",
};

export const LANGUAGES: Record<string, string> = {
  English: "Taught in English",
  Swedish: "Taught in Swedish",
  "Swedish/English":
    "Taught in Swedish, or in English when someone in the group doesn’t know Swedish",
};

/** The two internships are read at a workplace, though the source calls that distance teaching. */
const AT_A_WORKPLACE = new Set(["NBID72", "NBID86"]);

export function describeCampus(course: Course): string {
  const campuses = new Set(
    course.offerings?.map(({ campus }) => campus) ?? [course.campus]
  );
  return [...campuses]
    .map((campus) => {
      if (campus !== "Distans") {
        return campus;
      }
      return AT_A_WORKPLACE.has(course.id) ? "At a workplace" : "Distance";
    })
    .join(" or ");
}

/** Two programmes have both kinds, and a student takes one of each. */
export const KIND_NAMES = {
  "master profile": "Master profiles",
  "technical specialisation": "Technical specialisations",
} as const;

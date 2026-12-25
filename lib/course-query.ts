import { offeringsFor } from "@/lib/programme-offerings";
import type { ListedCourse, Offering, StudyTerm } from "@/types/course";

/** What the student is looking for. Kept in the page's address, so a search can be shared and the back button works. */
export interface CourseQuery {
  block: number | null;
  campus: string | null;
  examsWith: string[];
  examsWithout: string[];
  huvudomrade: string | null;
  /** The language you can follow it in; a "Swedish/English" course is found by both. */
  language: "English" | "Swedish" | null;
  level: "avancerad nivå" | "grundnivå" | null;
  period: 1 | 2 | null;
  /** Programme code, e.g. "6CDDD". */
  programme: string | null;
  /** Specialisation code within the programme. */
  specialisation: string | null;
  term: StudyTerm | null;
  text: string;
}

export const EMPTY_QUERY: CourseQuery = {
  block: null,
  campus: null,
  examsWith: [],
  examsWithout: [],
  huvudomrade: null,
  language: null,
  level: null,
  period: null,
  programme: null,
  specialisation: null,
  term: null,
  text: "",
};

const LEVELS = { a: "avancerad nivå", g: "grundnivå" } as const;

const LANGUAGES = { en: "English", sv: "Swedish" } as const;

const oneOf = <Value extends number>(
  text: string | null,
  values: readonly Value[]
): Value | null => values.find((value) => `${value}` === text) ?? null;

const readList = (text: string | null) =>
  text ? text.split(",").filter(Boolean) : [];

export function readQuery(params: URLSearchParams): CourseQuery {
  const level = params.get("level");
  const language = params.get("lang");
  return {
    block: oneOf(params.get("block"), [1, 2, 3, 4]),
    campus: params.get("campus") || null,
    examsWith: readList(params.get("exam")),
    examsWithout: readList(params.get("noexam")),
    huvudomrade: params.get("area") || null,
    language:
      language === "en" || language === "sv" ? LANGUAGES[language] : null,
    level: level === "a" || level === "g" ? LEVELS[level] : null,
    period: oneOf(params.get("period"), [1, 2]),
    programme: params.get("programme") || null,
    specialisation: params.get("spec") || null,
    term: oneOf(params.get("term"), [7, 8, 9]),
    text: params.get("q") ?? "",
  };
}

export function writeQuery(query: CourseQuery): URLSearchParams {
  const params = new URLSearchParams();
  const set = (name: string, value: number | string | null) => {
    if (value) {
      params.set(name, `${value}`);
    }
  };
  set("q", query.text.trim());
  set("programme", query.programme);
  set("spec", query.programme && query.specialisation);
  set("term", query.term);
  set("period", query.period);
  set("block", query.block);
  set("level", query.level && (query.level === LEVELS.a ? "a" : "g"));
  set("area", query.huvudomrade);
  set("campus", query.campus);
  set("lang", query.language && (query.language === "English" ? "en" : "sv"));
  set("exam", query.examsWith.join(","));
  set("noexam", query.examsWithout.join(","));
  return params;
}

/** Everything but the free text and the programme, which have their own places on the page. */
export function countFilters(query: CourseQuery): number {
  return [
    query.specialisation,
    query.term,
    query.period,
    query.block,
    query.level,
    query.huvudomrade,
    query.campus,
    query.language,
    ...query.examsWith,
    ...query.examsWithout,
  ].filter(Boolean).length;
}

const DIACRITICS = /\p{Diacritic}/gu;
/** "C++" and "C#" are words. */
const NOT_IN_WORD = /[^\p{L}\p{N}+#]+/u;
const NOT_IN_CODE = /[^a-z0-9]/g;
const LIKE_ONE = /[il]/g;

/** Lower case without accents, so "overforing" finds "Överföring". */
export const simplify = (text: string) =>
  text.normalize("NFD").replace(DIACRITICS, "").toLowerCase();

const toWords = (text: string) => text.split(NOT_IN_WORD).filter(Boolean);

/** "tsbk 07", "TSBK-07" and "TSBKO7" are all TSBK07. */
const toCode = (text: string) =>
  simplify(text)
    .replace(NOT_IN_CODE, "")
    .replaceAll("o", "0")
    .replace(LIKE_ONE, "1");

const SMALL_WORDS = new Set([
  "and",
  "for",
  "i",
  "in",
  "och",
  "of",
  "the",
  "to",
]);

const readInitials = (name: string) =>
  toWords(name)
    .filter((word) => !SMALL_WORDS.has(word))
    .map((word) => word[0])
    .join("");

interface SearchText {
  code: string;
  everything: string;
  initials: string[];
  names: string[];
  words: string[];
}

/** Worked out once per course: a list of 545 is searched many times for every letter typed. */
const searchTexts = new WeakMap<ListedCourse, SearchText>();

const readSearchText = (course: ListedCourse): SearchText => {
  const known = searchTexts.get(course);
  if (known) {
    return known;
  }
  const names = [course.name, course.nameSv].map(simplify);
  const text = {
    code: toCode(course.id),
    everything: simplify(
      [
        course.id,
        ...names,
        ...course.huvudomraden,
        ...(course.orientations ?? []),
        course.examinator ?? "",
      ].join(" ")
    ),
    initials: names.map(readInitials),
    names,
    words: names.flatMap(toWords),
  };
  searchTexts.set(course, text);
  return text;
};

/** Term, period, block and campus have to be true of one and the same offering. */
const offeringMatches = (offering: Offering, query: CourseQuery): boolean => {
  if (query.term && offering.term !== query.term) {
    return false;
  }
  if (query.campus && offering.campus !== query.campus) {
    return false;
  }
  if (
    query.programme &&
    offering.programmes &&
    !offering.programmes.includes(query.programme)
  ) {
    return false;
  }
  const periods = query.period ? [query.period] : ([1, 2] as const);
  return periods.some((period) => {
    const blocks = offering.periods[period];
    return blocks && (!query.block || blocks.includes(query.block));
  });
};

const programmeMatches = (course: ListedCourse, query: CourseQuery): boolean =>
  !query.programme ||
  course.inProgrammes.some(
    (place) =>
      place.code === query.programme &&
      (!query.term || place.term === query.term) &&
      (!query.specialisation || place.specialisation === query.specialisation)
  );

/** Best first: the code, how a name begins, whole words in a name, anywhere in a name, the subject or the examiner. Null = no match. */
const rankText = (course: ListedCourse, text: string): number | null => {
  const words = toWords(text);
  if (words.length === 0) {
    return 0;
  }
  const known = readSearchText(course);
  if (known.code.startsWith(toCode(text))) {
    return 0;
  }
  const phrase = words.join(" ");
  if (
    known.names.some((name) => name.startsWith(phrase)) ||
    (phrase.length > 1 &&
      phrase.length < 5 &&
      known.initials.some((initials) => initials.startsWith(phrase)))
  ) {
    return 1;
  }
  if (
    words.every((word) => known.words.some((other) => other.startsWith(word)))
  ) {
    return 2;
  }
  if (words.every((word) => known.names.some((name) => name.includes(word)))) {
    return 3;
  }
  return words.every((word) => known.everything.includes(word)) ? 4 : null;
};

const languageMatches = (course: ListedCourse, query: CourseQuery) =>
  !query.language || (course.language?.includes(query.language) ?? false);

/**
 * What a student should meet first. In a programme: what everyone there must take, then what most of its
 * specialisations hold. Without one: what most programmes give.
 */
const weigh = (course: ListedCourse, programme: string | null): number => {
  if (!programme) {
    return new Set(course.inProgrammes.map(({ code }) => code)).size;
  }
  const places = course.inProgrammes.filter(({ code }) => code === programme);
  return (
    new Set(places.map(({ specialisation }) => specialisation)).size +
    (places.some(({ ecv, specialisation }) => ecv === "C" && !specialisation)
      ? 100
      : 0)
  );
};

export function findCourses(
  courses: Iterable<ListedCourse>,
  query: CourseQuery
): ListedCourse[] {
  const text = simplify(query.text).trim();
  const found: { course: ListedCourse; rank: number; weight: number }[] = [];

  for (const course of courses) {
    const rank = rankText(course, text);
    if (
      rank !== null &&
      (!query.level || course.level === query.level) &&
      (!query.huvudomrade || course.huvudomraden.includes(query.huvudomrade)) &&
      query.examsWith.every((exam) =>
        (course.examination as string[]).includes(exam)
      ) &&
      !query.examsWithout.some((exam) =>
        (course.examination as string[]).includes(exam)
      ) &&
      languageMatches(course, query) &&
      programmeMatches(course, query) &&
      course.offerings.some((offering) => offeringMatches(offering, query))
    ) {
      found.push({ course, rank, weight: weigh(course, query.programme) });
    }
  }

  return found
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        b.weight - a.weight ||
        (a.course.id < b.course.id ? -1 : 1)
    )
    .map(({ course }) => course);
}

export type CourseSort = "code" | "hours" | "name" | "time";

const SORTS: readonly CourseSort[] = ["code", "hours", "name", "time"];

export const readSort = (text: string | null) =>
  SORTS.find((sort) => sort === text) ?? null;

/** When it starts, as one number: term, period, block. A course with no set block comes last in its period. */
const startOf = (course: ListedCourse, term: StudyTerm | null) =>
  Math.min(
    ...course.offerings
      .filter((offering) => !term || offering.term === term)
      .map(({ periods, term: given }) => {
        const period = periods[1] ? 1 : 2;
        return (
          given * 100 + period * 10 + Math.min(...(periods[period] ?? []), 9)
        );
      })
  );

/** The student's own order. Without one, the order of `findCourses` stands. */
export function sortCourses(
  courses: ListedCourse[],
  sort: CourseSort | null,
  term: StudyTerm | null
): ListedCourse[] {
  if (!sort) {
    return courses;
  }
  const byName = (a: ListedCourse, b: ListedCourse) =>
    a.name.localeCompare(b.name);
  if (sort === "time") {
    const start = new Map(
      courses.map((course) => [course, startOf(course, term)])
    );
    return [...courses].sort(
      (a, b) => (start.get(a) ?? 0) - (start.get(b) ?? 0) || byName(a, b)
    );
  }
  if (sort === "hours") {
    // Nought in the source means that nothing is planned yet
    const hours = (course: ListedCourse) =>
      course.hours?.scheduled || Number.MAX_SAFE_INTEGER;
    return [...courses].sort((a, b) => hours(a) - hours(b) || byName(a, b));
  }
  return [...courses].sort(
    sort === "name" ? byName : (a, b) => a.id.localeCompare(b.id)
  );
}

/**
 * The course as this programme has it: its own terms, and its own time where a course is given twice in a term.
 * Without a programme it has the terms an engineer has, see `offeringsFor`.
 */
export function forProgramme(
  course: ListedCourse,
  programme: string | null
): ListedCourse {
  const given = offeringsFor(course, programme);
  const isOwn = ({ programmes }: Offering) =>
    programmes?.includes(programme ?? "") ?? false;
  const offerings = given.filter(
    (offering) =>
      isOwn(offering) ||
      !given.some((other) => other.term === offering.term && isOwn(other))
  );
  return offerings.length === course.offerings.length
    ? course
    : {
        ...course,
        offerings,
        term: [...new Set(offerings.map(({ term }) => `${term}`))].sort(),
      };
}

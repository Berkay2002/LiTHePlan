import type { ListedCourse, Offering, StudyTerm } from "@/types/course";

/** What the student is looking for. Kept in the page's address, so a search can be shared and the back button works. */
export interface CourseQuery {
  block: number | null;
  campus: string | null;
  examsWith: string[];
  examsWithout: string[];
  huvudomrade: string | null;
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
  level: null,
  period: null,
  programme: null,
  specialisation: null,
  term: null,
  text: "",
};

const LEVELS = { a: "avancerad nivå", g: "grundnivå" } as const;

const oneOf = <Value extends number>(
  text: string | null,
  values: readonly Value[]
): Value | null => values.find((value) => `${value}` === text) ?? null;

const readList = (text: string | null) =>
  text ? text.split(",").filter(Boolean) : [];

export function readQuery(params: URLSearchParams): CourseQuery {
  const level = params.get("level");
  return {
    block: oneOf(params.get("block"), [1, 2, 3, 4]),
    campus: params.get("campus") || null,
    examsWith: readList(params.get("exam")),
    examsWithout: readList(params.get("noexam")),
    huvudomrade: params.get("area") || null,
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
    ...query.examsWith,
    ...query.examsWithout,
  ].filter(Boolean).length;
}

/** Lower case without accents, so "overforing" finds "Överföring". */
const simplify = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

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

/** 0 = the code starts with it, 1 = a name does, 2 = it is somewhere in there, null = no match. */
const rankText = (course: ListedCourse, words: string[]): number | null => {
  if (words.length === 0) {
    return 0;
  }
  const code = course.id.toLowerCase();
  if (words.length === 1 && code.startsWith(words[0])) {
    return 0;
  }
  const names = [course.name, course.nameSv].map(simplify);
  if (names.some((name) => name.startsWith(words.join(" ")))) {
    return 1;
  }
  const everything = simplify(
    [
      code,
      ...names,
      ...course.huvudomraden,
      ...(course.orientations ?? []),
      course.examinator ?? "",
    ].join(" ")
  );
  return words.every((word) => everything.includes(word)) ? 2 : null;
};

export function findCourses(
  courses: Iterable<ListedCourse>,
  query: CourseQuery
): ListedCourse[] {
  const words = simplify(query.text).split(/\s+/).filter(Boolean);
  const found: { course: ListedCourse; rank: number }[] = [];

  for (const course of courses) {
    const rank = rankText(course, words);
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
      programmeMatches(course, query) &&
      course.offerings.some((offering) => offeringMatches(offering, query))
    ) {
      found.push({ course, rank });
    }
  }

  return found
    .sort((a, b) => a.rank - b.rank || a.course.id.localeCompare(b.course.id))
    .map(({ course }) => course);
}

/** Puts the student's own programme first where a course is given at different times for different programmes. */
export function forProgramme(
  course: ListedCourse,
  programme: string | null
): ListedCourse {
  if (
    !(programme && course.offerings.some((offering) => offering.programmes))
  ) {
    return course;
  }
  const isOwn = (offering: Offering) =>
    offering.programmes?.includes(programme) ? 0 : 1;
  return {
    ...course,
    offerings: [...course.offerings].sort((a, b) => isOwn(a) - isOwn(b)),
  };
}

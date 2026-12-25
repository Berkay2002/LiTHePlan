import { describeTime } from "@/components/plan/places";
import { getExcludedCourses } from "@/lib/course-conflict-utils";
import { occasionsIn, termsOf } from "@/lib/course-occasions";
import { termNumber } from "@/lib/term-names";
import {
  STUDY_BLOCKS,
  STUDY_PERIODS,
  type StudyBlock,
  type StudyPeriod,
} from "@/lib/term-plan-schedule";
import type {
  CatalogueCourse,
  Course,
  Offering,
  Programme,
  RemovedCourse,
  StudyTerm,
} from "@/types/course";

type Periods = Offering["periods"];

/** One solid piece of a course: the blocks it takes on end, in one period or straight through both. */
export interface Slab {
  /** What it gives of the course's credits. Only on the first slab of a period. */
  credits: number | null;
  from: StudyBlock;
  period: StudyPeriod;
  span: 1 | 2;
  to: StudyBlock;
}

const blocksIn = (periods: Periods, period: StudyPeriod) =>
  STUDY_BLOCKS.filter((block) => periods[period]?.includes(block));

const runsOf = (blocks: StudyBlock[]) => {
  const runs: { from: StudyBlock; to: StudyBlock }[] = [];
  for (const block of blocks) {
    const last = runs.at(-1);
    if (last && last.to === block - 1) {
      last.to = block;
    } else {
      runs.push({ from: block, to: block });
    }
  }
  return runs;
};

/** Cuts a course into the pieces that stand in a term: blocks on end are one piece, however many. */
export function cutSlabs(periods: Periods, credits: number): Slab[] {
  const first = blocksIn(periods, 1);
  const second = blocksIn(periods, 2);
  const runsThrough = first.length > 0 && first.join() === second.join();
  const inBoth = periods[1] !== undefined && periods[2] !== undefined;
  if (runsThrough) {
    return runsOf(first).map((run, index) => ({
      ...run,
      credits: index === 0 ? credits : null,
      period: 1,
      span: 2,
    }));
  }
  return STUDY_PERIODS.flatMap((period) =>
    runsOf(period === 1 ? first : second).map((run, index) => ({
      ...run,
      credits: index === 0 ? credits / (inBoth ? 2 : 1) : null,
      period,
      span: 1 as const,
    }))
  );
}

/** One way to take a course: a term, and one of its times there. */
export interface Way<C extends Course = Course> {
  /** The course with this time first, as the plan wants it. */
  course: C;
  offering: Offering;
  term: StudyTerm;
}

/** Every way to take the course, in the order of the year. One given twice in a term is taken once: each time is a way. */
export const listWays = <C extends Course>(course: C): Way<C>[] =>
  termsOf(course).flatMap((term) =>
    occasionsIn(course, term)
      .flatMap((occasion) => {
        const offering = occasion.offerings?.find((one) => one.term === term);
        return offering ? [{ course: occasion, offering, term }] : [];
      })
      .sort(
        (a, b) =>
          Number(!a.offering.periods[1]) - Number(!b.offering.periods[1])
      )
  );

/**
 * When a course is given in a term, for a picture that can't show that only one of two times is taken:
 * "period 1, block 4 in Norrköping, or period 2, block 4 in Linköping", "period 1 or period 2, block 2".
 */
export function timesInWords(
  course: Course,
  term: StudyTerm,
  /** "term 9", or "term 3" for a master's student. */
  nameTerm: (term: StudyTerm) => string
): string {
  const ways = listWays(course).filter((way) => way.term === term);
  const times = ways.map(({ course: one }) => describeTime(one, term));
  const [first] = ways;
  const goesOn = first?.offering.continues;
  if (goesOn) {
    return `${times[0]}, goes on into ${nameTerm(goesOn.term)}`;
  }
  if (new Set(ways.map(({ offering }) => offering.campus)).size > 1) {
    return ways
      .map(({ offering }, index) => `${times[index]} in ${offering.campus}`)
      .join(", or ");
  }
  const blocks = new Set(times.map((time) => time.split(", ")[1]));
  return blocks.size === 1 && times.length > 1
    ? `${times.map((time) => time.split(", ")[0]).join(" or ")}, ${[...blocks][0]}`
    : times.join(", or ");
}

/** "Taught in Linköping, in English". The internships are "Distans" in the source, but at a workplace. */
export function teachingInWords(
  course: Pick<CatalogueCourse, "language" | "name" | "offerings">
): string {
  const places = [...new Set(course.offerings.map(({ campus }) => campus))];
  const isInternship = course.name.startsWith("Internship");
  const away = isInternship ? "At a workplace" : "Taught at a distance";
  const place = places.includes("Distans")
    ? away
    : `Taught in ${places.join(" and ")}`;
  const languages: Record<string, string> = {
    English: ", in English",
    Swedish: ", in Swedish",
    "Swedish/English":
      ", in Swedish, or in English when someone in the group doesn’t know Swedish",
  };
  return place + (languages[course.language ?? ""] ?? ", language not stated");
}

const SAYS_NOTHING = /^\W*$/;
const EXCLUSION =
  /^Overlapping|overlaps with|spring semester 2020|\b(degree|diploma|examen)\b.*[A-Z]{3,4}\d{2,3}|[A-Z]{3,4}\d{2,3}.*\bexamen\b/i;

/** What the course page's own notice says besides the exclusions, which are drawn. */
export const noticeOf = (text = ""): string =>
  text
    .split(/(?<=[.!?])\s+|\n+/)
    .filter((part) => !(SAYS_NOTHING.test(part) || EXCLUSION.test(part)))
    .join(" ");

/** Notes in a programme's plan that go against the plan's own table, in our words, by the term they are about. */
const DOUBTS: Record<string, { term: StudyTerm; text: string }> = {
  TDEI74: {
    term: 8,
    text: "A note in the plan for Industrial Engineering and Management says it moves to term 7 and isn’t given in spring 2028. Ask before you count on it.",
  },
  TMMS21: {
    term: 8,
    text: "A note in the plan for Industrial Engineering and Management says students admitted in autumn 2024 or later have it in term 6. Ask before you count on it.",
  },
};

export const doubtAbout = (id: string, term: StudyTerm): string | null =>
  DOUBTS[id]?.term === term ? DOUBTS[id].text : null;

/** Splits a long text after a whole sentence, so that a page can show the start and fold the rest. */
export function splitText(text: string, wanted = 400): [string, string] {
  if (text.length < wanted * 1.6) {
    return [text, ""];
  }
  const end = /[.!?]\s|\n/g;
  end.lastIndex = wanted;
  const cut = end.exec(text);
  return cut
    ? [text.slice(0, cut.index + 1).trim(), text.slice(cut.index + 1).trim()]
    : [text, ""];
}

const POINT = /^(?:and )?[•·*-]\s+/;
/** A line that ends in the middle of a sentence. "a)" and an address begin something of their own. */
const BROKEN_LINE = /(?<=[^\s.:!?])\s*\n\s*(?=\p{Ll}(?!\)|\w*:))/gu;

const AFTER_COMMA = /(?<=,)\s*\n\s*(?=\p{L}(?!\)|\w*:))/gu;

/** Some texts were typed with a new line where the window ended. Without a full stop at its end a text is a loose list. */
export const joinLines = (text: string) => {
  const joined = text.replace(AFTER_COMMA, " ");
  return /[.:!?]\s*$/.test(text) ? joined.replace(BROKEN_LINE, " ") : joined;
};

/** The university's lines, with the points of a list together and without the marks they were typed with. */
export function readLines(text: string): (string | string[])[] {
  const parts: (string | string[])[] = [];
  // Some have the points of a list in the middle of a line
  const lines = text
    .replaceAll("\u200b", "")
    .replaceAll("•", "\n•")
    .split("\n");
  for (const line of lines) {
    const words = line.trim().replace(POINT, "");
    const last = parts.at(-1);
    if (!words) {
      continue;
    }
    if (!POINT.test(line.trim())) {
      parts.push(words);
    } else if (Array.isArray(last)) {
      last.push(words);
    } else {
      parts.push([words]);
    }
  }
  return parts;
}

/** Letters in large type: shorter looks lost, longer is tiring to read. */
const LEAD = { least: 40, most: 240, wanted: 140 };
const SENTENCE_END =
  /(?<!\b(?:e\.g|i\.e|bl\.a|t\.ex|etc|incl|inkl|vs))[.!?](?=\s+[\p{Lu}\d]|$)/gu;

/** What a text may say in large type: whole sentences from its first line, or all of it. "" when it has none. */
export function leadOf(text: string): string {
  const [line] = text.split("\n");
  if (POINT.test(line)) {
    return "";
  }
  const ends = [...line.matchAll(SENTENCE_END)].map(({ index }) => index + 1);
  if (line === text) {
    // Nothing comes after it, so there is no sentence to break off
    ends.push(line.length);
  }
  const fitting = ends.filter((end) => end >= LEAD.least && end <= LEAD.most);
  const end = fitting.find((one) => one >= LEAD.wanted) ?? fitting.at(-1) ?? 0;
  return line.slice(0, end);
}

/** Some of the university's texts exist in Swedish only. */
export const languageOf = (text: string): "en" | "sv" =>
  /\b(och|att|för|med|som|är|kursen|eller)\b/i.test(text) ? "sv" : "en";

const PARTS = {
  C: "Compulsory",
  "C/E": "One of a group you choose from",
  E: "Elective",
  V: "Voluntary, doesn’t count in the degree",
} as const;
export const PART_ORDER = ["C", "C/E", "E", "V", ""];

/** The visitor's own programme first, with those where the course is the same, and how many the rest are. */
export function putOwnFirst<R extends { codes: string[] }>(
  rows: R[],
  programme: string | null
): { more: number; others: R[]; own: R | undefined } {
  const own =
    rows.length === 1
      ? rows[0]
      : rows.find(({ codes }) => programme && codes.includes(programme));
  const others = rows.filter((one) => one !== own);
  return { more: others.flatMap(({ codes }) => codes).length, others, own };
}

export const partInWords = (ecv: string) =>
  PARTS[ecv as keyof typeof PARTS] ?? "Compulsory or elective: not stated";

export interface ProgrammePart {
  ecv: string;
  /** Empty when it holds for the whole programme. */
  specialisations: string[];
}

export interface ProgrammeRow {
  code: string;
  isMaster: boolean;
  name: string;
  /** What this programme's plan says about the course, in the university's words, and where in the plan it says so. */
  notes: { text: string; where: string }[];
  parts: ProgrammePart[];
  terms: StudyTerm[];
}

/** The words two programmes put before every one of their specialisations. */
export const shorten = (specialisation: string) =>
  specialisation.replace(/^(Specialization|Master Profile( in)?) /, "");

/** The two kinds that some programmes have side by side: there a student chooses one of each. */
const KINDS = [
  { kind: "technical specialisation", start: /^Specialization / },
  { kind: "master profile", start: /^Master Profile / },
] as const;

export interface NamedSpecialisation {
  code: string;
  /** Null in a programme with one kind only. */
  kind: (typeof KINDS)[number]["kind"] | null;
  name: string;
}

/** A programme's specialisations by name, and of which kind each is where there are two. */
export function nameSpecialisations({
  specialisations,
}: Pick<Programme, "specialisations">): NamedSpecialisation[] {
  const kindOf = (name: string) =>
    KINDS.find(({ start }) => start.test(name))?.kind ?? null;
  const hasTwo =
    new Set(specialisations.map(({ name }) => kindOf(name))).size > 1;
  return specialisations.map(({ code, name }) => ({
    code,
    kind: hasTwo ? kindOf(name) : null,
    name: shorten(name),
  }));
}

/** Two profiles by what a student has read before. As a subject, "Elective in External" says nothing. */
const BY_BACKGROUND = ["External", "Internal"];

/** In a sentence: two of different kinds can have the same name. */
export const sayName = ({ kind, name }: NamedSpecialisation) => {
  const said = BY_BACKGROUND.includes(name) ? "profile" : kind;
  return said ? `the ${said} ${name}` : name;
};

/** "Bioengineering, term 9", or nothing for a note that stands wherever the course does. */
function whereInPlan(
  rows: { specialisation: string | null; term: StudyTerm }[],
  programme: Programme
): string {
  if (rows.length === 0) {
    return "";
  }
  const names = nameSpecialisations(programme)
    .filter(({ code }) => rows.some((row) => row.specialisation === code))
    .map(sayName);
  const terms = [
    ...new Set(rows.map(({ term }) => termNumber(term, programme.kind))),
  ];
  return [...names, `term ${terms.sort().join(" and ")}`].join(", ");
}

/** One row per programme: what the course is there, and for which specialisations it is something else. */
export function groupProgrammes(
  course: Pick<CatalogueCourse, "inProgrammes" | "planNotes">,
  programmes: Programme[]
): ProgrammeRow[] {
  const codes = [...new Set(course.inProgrammes.map(({ code }) => code))];
  const rows = codes.flatMap((code) => {
    const programme = programmes.find((one) => one.code === code);
    if (!programme) {
      return [];
    }
    const places = course.inProgrammes.filter((place) => place.code === code);
    const saidNames = new Map(
      nameSpecialisations(programme).map((one) => [one.code, sayName(one)])
    );
    const general = new Set(
      places.filter((p) => p.specialisation === null).map((p) => p.ecv)
    );
    const parts = PART_ORDER.flatMap((ecv): ProgrammePart[] => {
      const same = places.filter((place) => place.ecv === ecv);
      if (same.length === 0) {
        return [];
      }
      if (general.has(ecv)) {
        return [{ ecv, specialisations: [] }];
      }
      const names = new Set(
        same.map(
          ({ specialisation }) =>
            saidNames.get(`${specialisation}`) ?? `${specialisation}`
        )
      );
      return [{ ecv, specialisations: [...names].sort() }];
    });
    return [
      {
        code,
        isMaster: programme.kind === "master",
        name: programme.name,
        notes: (course.planNotes ?? [])
          .filter((note) => note.programmes.includes(code))
          .map(({ standsOn, text }) => ({
            text,
            where: whereInPlan(
              standsOn?.filter((row) => row.programme === code) ?? [],
              programme
            ),
          })),
        parts,
        terms: [...new Set(places.map(({ term }) => term))].sort(),
      },
    ];
  });
  const weight = ({ parts }: ProgrammeRow) =>
    Math.min(...parts.map(({ ecv }) => PART_ORDER.indexOf(ecv)));
  return rows.sort(
    (a, b) => weight(a) - weight(b) || a.name.localeCompare(b.name)
  );
}

export type JoinedRow = Omit<ProgrammeRow, "code" | "name"> & {
  programmes: { code: string; name: string }[];
};

/** Programmes where the course is the same thing in the same terms, as one row with all their names. */
export function joinAlike(rows: ProgrammeRow[]): JoinedRow[] {
  const joined = new Map<string, JoinedRow>();
  for (const { code, name, ...row } of rows) {
    const key = JSON.stringify([row.parts, row.terms, row.notes, row.isMaster]);
    const same = joined.get(key);
    if (same) {
      same.programmes.push({ code, name });
    } else {
      joined.set(key, { ...row, programmes: [{ code, name }] });
    }
  }
  return [...joined.values()];
}

export interface ExcludedCourse {
  id: string;
  /** Null when the site knows nothing but the code. */
  name: string | null;
  /** It has a page here. */
  onSite: boolean;
}

/** Courses that can't be in the same degree, whichever of the two pages says so. */
export function findExcluded(
  course: CatalogueCourse,
  courses: CatalogueCourse[],
  removed: RemovedCourse[]
): ExcludedCourse[] {
  const own = getExcludedCourses(course);
  const others = courses
    .filter((other) => getExcludedCourses(other).includes(course.id))
    .map(({ id }) => id);
  return [...new Set([...own, ...others])]
    .map((id) => {
      const known = courses.find((other) => other.id === id);
      const gone = removed.find(({ code }) => code === id);
      return {
        id,
        name: known?.name ?? gone?.name ?? null,
        onSite: Boolean(known),
      };
    })
    .sort(
      (a, b) =>
        Number(b.onSite) - Number(a.onSite) ||
        Number(b.name !== null) - Number(a.name !== null) ||
        a.id.localeCompare(b.id)
    );
}

/** A course that could stand beside this one, in the place it would take. */
export interface Neighbour {
  block: StudyBlock;
  id: string;
  name: string;
  period: StudyPeriod;
  span: 1 | 2;
}

/** The single place a course takes, or null when it takes more than one row. */
const placeOf = ({
  periods,
}: Offering): Omit<Neighbour, "id" | "name"> | null => {
  const [slab, ...rest] = cutSlabs(periods, 0);
  return slab && rest.length === 0 && slab.from === slab.to
    ? { block: slab.from, period: slab.period, span: slab.span }
    : null;
};

/** How much two courses are for the same students: programmes above all, then specialisation and subject. */
const closeness = (a: CatalogueCourse, b: CatalogueCourse, term: StudyTerm) => {
  const placesOf = (course: CatalogueCourse) =>
    course.inProgrammes.filter((place) => place.term === term);
  const share = (key: "code" | "specialisation") => {
    const mine = new Set(placesOf(a).map((place) => place[key]));
    const theirs = new Set(placesOf(b).map((place) => place[key]));
    mine.delete(null as never);
    theirs.delete(null as never);
    const both = [...mine].filter((value) => theirs.has(value)).length;
    const all = new Set([...mine, ...theirs]).size;
    return all > 0 ? both / all : 0;
  };
  const programmes = share("code");
  const sameSubject = b.huvudomraden.some((area) =>
    a.huvudomraden.includes(area)
  );
  return programmes > 0
    ? programmes + 2 * share("specialisation") + (sameSubject ? 0.5 : 0)
    : 0;
};

/**
 * Fills the places a course leaves open in a term with the courses closest to it, one for each place.
 * Each of them fits with the course itself; they needn't be right for each other in one degree.
 */
export function findNeighbours(
  course: CatalogueCourse,
  offering: Offering,
  courses: CatalogueCourse[],
  excluded: ReadonlySet<string>
): Neighbour[] {
  const { term } = offering;
  const open = new Set(
    STUDY_PERIODS.flatMap((period) =>
      STUDY_BLOCKS.filter(
        (block) => !offering.periods[period]?.includes(block)
      ).map((block) => `${period}-${block}`)
    )
  );
  const candidates = courses
    .flatMap((other) => {
      const [time, ...more] = other.offerings.filter((o) => o.term === term);
      const place = time && more.length === 0 ? placeOf(time) : null;
      const score = place ? closeness(course, other, term) : 0;
      return place &&
        score > 0 &&
        other.id !== course.id &&
        time.campus === offering.campus &&
        !excluded.has(other.id)
        ? [{ ...place, id: other.id, name: other.name, score }]
        : [];
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));

  const chosen: Neighbour[] = [];
  for (const { score: _score, ...one } of candidates) {
    const places = (one.span === 2 ? STUDY_PERIODS : [one.period]).map(
      (period) => `${period}-${one.block}`
    );
    if (places.every((place) => open.has(place))) {
      chosen.push(one);
      for (const place of places) {
        open.delete(place);
      }
    }
  }
  return chosen.sort((a, b) => a.block - b.block || a.period - b.period);
}

export const gradingInWords = (grading: string) =>
  grading.includes("3") ? "Graded 3, 4 or 5" : "Pass or fail";

/** Where a course's scheduled hours stand among the courses with as many hours in all. */
export interface HoursRank {
  fewer: number;
  more: number;
  others: number;
}

/** Fewer than this and "of the 8 others" says nothing. */
const LEAST_OTHERS = 20;

export function rankHours(
  { hours, id }: Pick<CatalogueCourse, "hours" | "id">,
  courses: Pick<CatalogueCourse, "hours" | "id">[]
): HoursRank | null {
  if (!hours?.scheduled || hours.self === null) {
    return null;
  }
  const { scheduled, self } = hours;
  // 0 is often a field nobody filled in, so those aren't compared
  const others = courses.flatMap((other) =>
    other.id !== id &&
    other.hours?.scheduled &&
    other.hours.self !== null &&
    other.hours.scheduled + other.hours.self === scheduled + self
      ? [other.hours.scheduled]
      : []
  );
  return others.length < LEAST_OTHERS
    ? null
    : {
        fewer: others.filter((one) => one < scheduled).length,
        more: others.filter((one) => one > scheduled).length,
        others: others.length,
      };
}

/** More or less only where it holds for over half of them: 48 hours is the middle, not much. */
export function sayRank(
  { fewer, more, others }: HoursRank,
  total: number
): string {
  if (fewer * 2 > others) {
    return `More scheduled than in ${fewer} of the ${others} other courses with ${total} hours.`;
  }
  return more * 2 > others
    ? `Less scheduled than in ${more} of the ${others} other courses with ${total} hours.`
    : `About as much scheduled as in most courses with ${total} hours: ${fewer} have less, ${more} have more.`;
}

const wordsLike = (words: string[], flags: string) =>
  new RegExp(
    `(?<![\\p{L}\\d])(${words
      .sort((a, b) => b.length - a.length)
      .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|")})(?![\\p{L}\\d])`,
    flags
  );

/**
 * Cuts a text where it first names each of these courses: words, and the course those words mean. `whole` is the text
 * this one is a line of. "Machine learning" can be a skill or the course, so a course is known by its code if that
 * stands there, else by its name as it is written, and only then by the same words in small letters.
 */
export function splitNamed(
  text: string,
  named: { id: string; name: string }[],
  whole = text
): { id: string | null; words: string }[] {
  const byWord = new Map(
    named.flatMap(({ id, name }): [string, string][] => {
      const found = whole.match(wordsLike([id, name], "giu")) ?? [];
      const best =
        found.find((words) => words.toUpperCase() === id) ??
        found.find((words) => words === name) ??
        found[0];
      return best ? [[best, id]] : [];
    })
  );
  if (byWord.size === 0) {
    return [{ id: null, words: text }];
  }
  const seen = new Set<string>();
  return text
    .split(wordsLike([...byWord.keys()], "gu"))
    .filter(Boolean)
    .map((words) => {
      const id = byWord.get(words);
      if (!id || seen.has(id)) {
        return { id: null, words };
      }
      seen.add(id);
      return { id, words };
    });
}

/** Said after the programmes: "one of a group you choose from in 2" takes two readings. */
const FROM_A_GROUP = "you choose it from a group";

/** "Compulsory in a specialisation in 4 programmes, in 2 you choose it from a group, elective in 2": what the course is, in one line. */
export function sumUpProgrammes(rows: ProgrammeRow[]): string {
  const kinds = rows.map(({ parts }) => {
    const [{ ecv, specialisations }] = parts;
    if (ecv === "C") {
      return specialisations.length > 0
        ? "compulsory in a specialisation"
        : "compulsory";
    }
    return (
      {
        "C/E": FROM_A_GROUP,
        E: "elective",
        V: "voluntary",
      }[ecv] ?? "not stated whether it is compulsory"
    );
  });
  // `rows` has the weightiest first, and a Map keeps that order
  const counts = new Map<string, number>();
  for (const kind of kinds) {
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  const text = [...counts]
    .map(([kind, count], index) => {
      const number = count === 1 ? "one" : `${count}`;
      const noun = count === 1 ? " programme" : " programmes";
      const where = `in ${number}${index === 0 ? noun : ""}`;
      return kind === FROM_A_GROUP ? `${where} ${kind}` : `${kind} ${where}`;
    })
    .join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

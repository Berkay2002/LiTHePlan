import { getExcludedCourses } from "@/lib/course-conflict-utils";
import {
  STUDY_BLOCKS,
  STUDY_PERIODS,
  type StudyBlock,
  type StudyPeriod,
} from "@/lib/term-plan-schedule";
import type {
  CatalogueCourse,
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

/** Every way to take the course, in the order of the year. A course given twice in a term is taken once: each occasion is a way. */
export const listWays = (offerings: Offering[]): Offering[] =>
  [...offerings].sort(
    (a, b) => a.term - b.term || Number(!a.periods[1]) - Number(!b.periods[1])
  );

/** Splits a long text after a whole sentence, so that a page can show the start and fold the rest. */
export function splitText(text: string, wanted = 600): [string, string] {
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

/** Some of the university's texts exist in Swedish only. */
export const languageOf = (text: string): "en" | "sv" =>
  /\b(och|att|för|med|som|är|kursen|eller)\b/i.test(text) ? "sv" : "en";

const PARTS = {
  C: "Compulsory",
  "C/E": "One of a group to choose from",
  E: "Elective",
  V: "Voluntary, doesn’t count in the degree",
} as const;
const PART_ORDER = ["C", "C/E", "E", "V", ""];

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
  parts: ProgrammePart[];
  terms: StudyTerm[];
}

/** One row per programme: what the course is there, and for which specialisations it is something else. */
export function groupProgrammes(
  course: Pick<CatalogueCourse, "inProgrammes">,
  programmes: Programme[]
): ProgrammeRow[] {
  const codes = [...new Set(course.inProgrammes.map(({ code }) => code))];
  const rows = codes.flatMap((code) => {
    const programme = programmes.find((one) => one.code === code);
    if (!programme) {
      return [];
    }
    const places = course.inProgrammes.filter((place) => place.code === code);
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
            programme.specialisations.find((s) => s.code === specialisation)
              ?.name ?? `${specialisation}`
        )
      );
      return [{ ecv, specialisations: [...names].sort() }];
    });
    return [
      {
        code,
        isMaster: programme.kind === "master",
        name: programme.name,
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
const placeOf = ({ periods }: Offering): Omit<
  Neighbour,
  "id" | "name"
> | null => {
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

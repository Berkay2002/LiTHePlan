import {
  joinWords,
  layoutTerm,
  type Place,
  placeKey,
} from "@/components/plan/places";
import { getCourse, listedCourses } from "@/lib/catalogue";
import { doCoursesConflict } from "@/lib/course-conflict-utils";
import { occasionsIn } from "@/lib/course-occasions";
import {
  type CourseQuery,
  EMPTY_QUERY,
  findCourses,
  forProgramme,
} from "@/lib/course-query";
import { findClashesWith, fitsPlan } from "@/lib/plan-checks";
import type { PlanCodes } from "@/lib/plan-link";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import {
  getCourseBlocksForPeriod,
  STUDY_PERIODS,
} from "@/lib/term-plan-schedule";
import type { ListedCourse } from "@/types/course";
import { createEmptyProfile } from "@/types/profile";

/** A real plan for Computer Science and Software Engineering, 90 hp. The test beside this says what must stay true. */
export const EXAMPLE = {
  /** Stood in the same place as `rival` at first; its other time ends the clash. */
  moved: { from: 7, id: "TDDD04", rival: "TDTS08", to: 9 },
  plan: {
    7: ["TDDE01", "TDTS08", "TDDD56", "TDDE45", "TDDD07"],
    8: ["TAOP88", "TSBK07", "TDDE07", "TDDD20", "TDDE31"],
    9: ["TDDE15", "TDDC90", "TDDD04", "TSBB22"],
  } satisfies PlanCodes,
  programme: "6CMJU",
} as const;

export function planOf(codes: Readonly<Record<7 | 8 | 9, readonly string[]>>) {
  const plan = createEmptyProfile("Example");
  for (const term of MASTER_PROGRAM_TERMS) {
    plan.terms[term] = codes[term].flatMap((id) => getCourse(id) ?? []);
  }
  return plan;
}

const plan = planOf(EXAMPLE.plan);
const planned = new Set(
  Object.values(plan.terms).flatMap((courses) => courses.map(({ id }) => id))
);

/** A course that the example student could still take, at the time it would get. */
export interface Candidate {
  /** Keys of the candidates that can't be taken beside it. */
  against: string[];
  id: string;
  isBasic: boolean;
  /** "9-TDDE16": a course can be a candidate in two terms. */
  key: string;
  name: string;
  /** Every place it takes, as `placeKey`. */
  places: string[];
}

export interface OpenPlace extends Place {
  courses: Candidate[];
  key: string;
  /** One or two short names of them. */
  names: string;
}

type Found = Omit<Candidate, "against"> & {
  course: ListedCourse;
  term: MasterProgramTerm;
};

/** What the planner's list shows a student of this programme, with this plan, when the place is pressed. */
const findFitting = (place: Place): Found[] =>
  findCourses(listedCourses, {
    ...EMPTY_QUERY,
    ...place,
    programme: EXAMPLE.programme,
  }).flatMap((listed) => {
    const { term } = place;
    const course = forProgramme(listed, EXAMPLE.programme);
    if (planned.has(course.id) || !fitsPlan(plan, course)) {
      return [];
    }
    const free = occasionsIn(course, term).find(
      (occasion) => findClashesWith(plan, occasion, term).length === 0
    );
    const places = STUDY_PERIODS.flatMap((period) =>
      free
        ? getCourseBlocksForPeriod(free, period, term).map((block) =>
            placeKey({ block, period, term })
          )
        : []
    );
    return free && places.includes(placeKey(place))
      ? [
          {
            course: free as ListedCourse,
            id: course.id,
            isBasic: course.level === "grundnivå",
            key: `${term}-${course.id}`,
            name: course.name,
            places,
            term,
          },
        ]
      : [];
  });

const isAgainst = (one: Found, other: Found) => {
  if (one.id === other.id || doCoursesConflict(one.course, other.course)) {
    return true;
  }
  const beside = createEmptyProfile("Example");
  beside.terms[one.term] = [one.course];
  return (
    one.term === other.term &&
    findClashesWith(beside, other.course, one.term).length > 0
  );
};

/** Two names in a place stay within two lines. */
const ROOM = 42;

const shortNames = (courses: Found[]) => {
  const [first = "", second = ""] = courses
    .map(({ name }) => name)
    .sort((a, b) => a.length - b.length || a.localeCompare(b));
  const both = `${first}, ${second}`;
  return second && both.length <= ROOM ? both : first;
};

/** The example's open places, with every course that fits in each. */
export const openPlaces: OpenPlace[] = (() => {
  const found = MASTER_PROGRAM_TERMS.flatMap((term) =>
    layoutTerm(plan.terms[term], term).gaps.map((gap) => ({
      courses: findFitting({ ...gap, term }),
      place: { ...gap, term },
    }))
  );
  const every = [
    ...new Map(
      found.flatMap(({ courses }) => courses).map((one) => [one.key, one])
    ).values(),
  ];
  return found.map(({ courses, place }) => ({
    ...place,
    courses: courses.map((one) => ({
      against: every
        .filter((other) => other.key !== one.key && isAgainst(one, other))
        .map(({ key }) => key),
      id: one.id,
      isBasic: one.isBasic,
      key: one.key,
      name: one.name,
      places: one.places,
    })),
    key: placeKey(place),
    names: shortNames(courses),
  }));
})();

/** The place that the page looks into first: the one with the most to choose from. */
export const firstPlace = openPlaces.reduce((best, place) =>
  place.courses.length > best.courses.length ? place : best
);

/** The course in each place that is taken. */
export const takenPlaces = Object.fromEntries(
  MASTER_PROGRAM_TERMS.flatMap((term) =>
    layoutTerm(plan.terms[term], term).pieces.flatMap(
      ({ block, course, span, startsIn }) =>
        (span === 2 ? STUDY_PERIODS : [startsIn]).map((period) => [
          placeKey({ block, period, term }),
          {
            id: course.id,
            isBasic: course.level === "grundnivå",
            name: course.name,
          },
        ])
    )
  )
);

export const buildExample = () =>
  MASTER_PROGRAM_TERMS.map((term) => ({
    open: openPlaces.filter((place) => place.term === term),
    pieces: layoutTerm(plan.terms[term], term).pieces,
    term,
  }));

/** The search on the page: each step asks for one thing more, and the planner answers the same to the same address. */
const STEPS: { ask: Partial<CourseQuery>; words: string }[] = [
  { ask: {}, words: "in my programme" },
  {
    ask: { level: "avancerad nivå", term: 9 },
    words: "avancerad nivå, in term 9",
  },
  { ask: { examsWithout: ["TEN"] }, words: "without a written exam" },
];

export function narrowDown() {
  let query: CourseQuery = { ...EMPTY_QUERY, programme: EXAMPLE.programme };
  const steps = STEPS.map(({ ask, words }) => {
    query = { ...query, ...ask };
    return { courses: findCourses(listedCourses, query), query, words };
  });
  const last = steps.at(-1)?.courses ?? [];
  const fitting = new Set(
    openPlaces
      .filter(({ term }) => term === query.term)
      .flatMap(({ courses }) => courses.map(({ id }) => id))
  );
  return { fitting: last.filter(({ id }) => fitting.has(id)), steps };
}

/** Two courses that never clash, and still can't both count. */
export const PAIR = ["TDDC17", "TNM096"] as const;

/** Both fit in the plan: a choice somebody could really stand before. */
export const CHOICE = ["TDDE16", "TEIM11"] as const;

/** What a friend who opens the link has in their own plan too. */
export const FRIENDS = ["TDDE01", "TDDD56", "TDDE07", "TDDE15"];

/** The course that is looked at closely: taken in term 7 or 9, with others that build on it. */
export const CLOSE = "TDDE01";

export const known = (id: string) => {
  const course = getCourse(id);
  if (!course) {
    throw new Error(`${id} is no longer in the catalogue`);
  }
  return course;
};

/** "7 or 9" */
export const inTerms = (id: string) =>
  joinWords([...new Set(known(id).offerings.map(({ term }) => term))], "or");

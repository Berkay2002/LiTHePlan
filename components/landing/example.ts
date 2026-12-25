import {
  countPerPlace,
  findFreeTerms,
  layoutTerm,
  type Place,
  placeKey,
} from "@/components/plan/places";
import { getCourse, listedCourses } from "@/lib/catalogue";
import { EMPTY_QUERY, findCourses } from "@/lib/course-query";
import type { PlanCodes } from "@/lib/plan-link";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import { createEmptyProfile, type StudentProfile } from "@/types/profile";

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

/** Two names in a place stay within two lines. */
const ROOM = 42;

/** For every open place: how many courses fit, and one or two short names of them from the plan's own programme. */
export function findOpenPlaces(plan: StudentProfile) {
  const free = findFreeTerms(plan, listedCourses);
  const planned = new Set(
    Object.values(plan.terms).flatMap((courses) => courses.map(({ id }) => id))
  );
  const counts = countPerPlace(listedCourses, null, free, planned);
  return (place: Place) => {
    const [first = "", second = ""] = findCourses(listedCourses, {
      ...EMPTY_QUERY,
      ...place,
      programme: EXAMPLE.programme,
    })
      .filter(
        ({ id }) => !planned.has(id) && free.get(id)?.includes(place.term)
      )
      .map(({ name }) => name)
      .sort((a, b) => a.length - b.length || a.localeCompare(b));
    const both = `${first}, ${second}`;
    return {
      count: counts.get(placeKey(place)) ?? 0,
      names: second && both.length <= ROOM ? both : first,
    };
  };
}

export function buildExample() {
  const plan = planOf(EXAMPLE.plan);
  const lookInto = findOpenPlaces(plan);
  return MASTER_PROGRAM_TERMS.map((term) => {
    const { gaps, pieces } = layoutTerm(plan.terms[term], term);
    return {
      open: gaps.map((gap) => ({ ...gap, ...lookInto({ ...gap, term }) })),
      pieces,
      term,
    };
  });
}

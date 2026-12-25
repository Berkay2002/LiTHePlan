import type { Course, Offering, StudyTerm } from "@/types/course";

/**
 * Three courses are given twice in one term (TEAE01, TSBK38, NBID86). Everything that asks when a course is read
 * takes the first offering of the term, so an occasion is chosen by putting it first.
 */
export function withOccasion<Item extends Course>(
  course: Item,
  occasion: Offering
): Item {
  return {
    ...course,
    offerings: [
      occasion,
      ...(course.offerings ?? []).filter((offering) => offering !== occasion),
    ],
  };
}

/** The occasions a student can choose from: their programme's own, or all when the programme names none. */
export function findOccasions(
  course: Course,
  term: StudyTerm,
  programme: string | null
): Offering[] {
  const all = (course.offerings ?? []).filter(
    (offering) => offering.term === term
  );
  const own = all.filter(
    ({ programmes }) => programme && programmes?.includes(programme)
  );
  return own.length > 0 ? own : all;
}

const isSame = (one: Offering, other: Offering) =>
  one.term === other.term &&
  one.campus === other.campus &&
  JSON.stringify(one.periods) === JSON.stringify(other.periods);

/** Today's facts about a saved course, with the occasion the student once chose still first. */
export function keepOccasion<Item extends Course>(
  course: Item,
  saved: Course
): Item {
  let kept = course;
  for (const term of [9, 8, 7] as const) {
    const chosen = saved.offerings?.find((offering) => offering.term === term);
    const same = chosen && course.offerings?.find((o) => isSame(o, chosen));
    if (same && findOccasions(kept, term, null)[0] !== same) {
      kept = withOccasion(kept, same);
    }
  }
  return kept;
}

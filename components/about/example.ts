import {
  countPerPlace,
  findFreeTerms,
  layoutTerm,
  placeKey,
} from "@/components/plan/places";
import { catalogue, getCourse, listedCourses } from "@/lib/catalogue";
import type { Course } from "@/types/course";
import { createEmptyProfile } from "@/types/profile";

export const EXAMPLE_TERM = 8;

/** One period in one block, then the next period in another: the kind of course the page explains. */
const changesBlock = (course: Course) =>
  course.level === "avancerad nivå" &&
  layoutTerm([course], EXAMPLE_TERM).steps.length > 0;

/** Computer Graphics, for as long as it changes block; the next course that does if the university moves it. */
export function findExample() {
  const course = [getCourse("TSBK07"), ...catalogue.courses].find(
    (value) => value && changesBlock(value)
  );
  if (!course) {
    return null;
  }
  const {
    gaps: [open],
    steps: [{ from, to }],
  } = layoutTerm([course], EXAMPLE_TERM);

  const plan = createEmptyProfile("Example");
  plan.terms[EXAMPLE_TERM] = [course];
  const fits = countPerPlace(
    listedCourses,
    null,
    findFreeTerms(plan, listedCourses),
    new Set([course.id])
  ).get(placeKey({ ...open, term: EXAMPLE_TERM }));

  return { course, fits, from, open, to };
}

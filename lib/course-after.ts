import type { MasterProgramTerm } from "@/lib/profile-constants";
import type { ListedCourse, Offering } from "@/types/course";

/** The six periods of the three terms, in order: 0 is term 7, period 1. */
type Moment = number;

const momentOf = (term: number, period: number): Moment =>
  (term - 7) * 2 + period - 1;

const periodsOf = ({ periods }: Pick<Offering, "periods">) =>
  Object.keys(periods).map(Number);

const startOf = (offering: Offering): Moment =>
  momentOf(offering.term, Math.min(...periodsOf(offering)));

/** The last period a course takes, in the next term for one that goes on there. */
export const endOf = ({ continues, ...offering }: Offering): Moment =>
  momentOf(
    (continues ?? offering).term,
    Math.max(...periodsOf(continues ?? offering))
  );

/** A course that names another one as something to know before. */
export interface LaterCourse {
  id: string;
  name: string;
  /** Codes of the programmes that have it in their plans. */
  programmes: string[];
  /** Every moment it starts, the last one last. */
  starts: Moment[];
}

/** What to go on with: the courses this one's own page names first, then those that name it as something to know before. */
export const idsAfter = (
  id: string,
  { continues, opens }: { continues: { ids: string[] }; opens: string[] }
): string[] =>
  [...new Set([...continues.ids, ...opens])].filter((other) => other !== id);

/** The courses by the last time they are given, so that each has one place however the student chooses. */
export const listLater = (
  courses: Pick<ListedCourse, "id" | "inProgrammes" | "name" | "offerings">[]
): LaterCourse[] =>
  courses
    .map(({ id, inProgrammes, name, offerings }) => ({
      id,
      name,
      programmes: [...new Set(inProgrammes.map(({ code }) => code))],
      starts: offerings.map(startOf).sort((a, b) => a - b),
    }))
    .sort(
      (a, b) => lastStart(a) - lastStart(b) || a.name.localeCompare(b.name)
    );

export const lastStart = ({ starts }: LaterCourse): Moment =>
  starts.at(-1) ?? 0;

export const termAt = (moment: Moment) =>
  (Math.floor(moment / 2) + 7) as MasterProgramTerm;

/** True when it can still be taken once a course that ends then is done. Side by side in one period is not after. */
export const comesAfter = (later: LaterCourse, end: Moment): boolean =>
  lastStart(later) > end;

export const countAfter = (later: LaterCourse[], end: Moment): number =>
  later.filter((one) => comesAfter(one, end)).length;

/** The end of the sentence "Taken in term 7, …". */
export function sayAfter(count: number, all: number): string {
  if (all === 1) {
    return count === 1 ? "it comes after" : "it doesn’t come after";
  }
  if (count === 0) {
    return `none of the ${all} comes after it`;
  }
  return count === all
    ? `all ${all} come after it`
    : `${count} of the ${all} ${count === 1 ? "comes" : "come"} after it`;
}

/** And for a course with one time only, where some of them are given too early. */
export function sayGiven(count: number, all: number): string {
  if (count === 0) {
    return all === 1 ? "but not after it" : "but none is given after it";
  }
  return `${count} ${count === 1 ? "is" : "are"} given after it`;
}

/** The same said on its own, beside a term. */
export function sayBuilding(count: number, all: number): string {
  if (all === 1) {
    return count === 1
      ? "the course that builds on it comes after"
      : "the course that builds on it doesn’t come after";
  }
  if (count === 0) {
    return `none of the ${all} courses that build on it comes after`;
  }
  return count === all
    ? `all ${all} courses that build on it come after`
    : `${count} of the ${all} courses that build on it ${count === 1 ? "comes" : "come"} after`;
}

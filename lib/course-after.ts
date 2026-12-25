import type { MasterProgramTerm } from "@/lib/profile-constants";
import { offeringsFor } from "@/lib/programme-offerings";
import { kindOf } from "@/lib/term-names";
import type { ListedCourse, Offering, Programme } from "@/types/course";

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
  /** Every moment it starts for each kind of student, the last one last. Empty when no programme of that kind has it. */
  starts: Record<Reader, Moment[]>;
}

/** Many courses are given again in a term that only master's students have. */
type Reader = NonNullable<Programme["kind"]>;

/** `offeringsFor` takes a programme no plan has as any programme of its kind. */
export const ANY_PROGRAMME: Record<Reader, string> = {
  civilingenjör: "6C",
  master: "6M",
};

const LISTED_BY_CODE = /^([A-Z]{3,4}\d{2,3})\b/;

/**
 * The page's own courses to go on with. In a list of codes only the codes count: "TMKA04: Wood – Innovation" is not
 * surely the TMKA13 that has the same name today, and nothing says that the one replaced the other.
 */
const idsNamed = ({ ids, text }: { ids: string[]; text: string }) => {
  const codes = text.split("\n").map((line) => line.match(LISTED_BY_CODE)?.[1]);
  return codes.every(Boolean) ? ids.filter((id) => codes.includes(id)) : ids;
};

/** What to go on with: the courses this one's own page names first, then those that name it as something to know before. */
export const idsAfter = (
  id: string,
  {
    continues,
    opens,
  }: { continues: { ids: string[]; text: string }; opens: string[] }
): string[] =>
  [...new Set([...idsNamed(continues), ...opens])].filter(
    (other) => other !== id
  );

/** Named to go on with on the Swedish page alone, read there by hand. The site quotes the English one. */
export const NAMED_IN_SWEDISH: Record<string, string> = {
  TETS37: "TETS36",
  TKMJ24: "TKMJ31",
  TMME28: "TMMV11",
  TMQU08: "TETS56",
};

export const listLater = (
  courses: Pick<ListedCourse, "id" | "inProgrammes" | "name" | "offerings">[]
): LaterCourse[] =>
  courses.map((course) => {
    const startsFor = (reader: Reader) =>
      course.inProgrammes.some(({ code }) => kindOf(code) === reader)
        ? offeringsFor(course, ANY_PROGRAMME[reader])
            .map(startOf)
            .sort((a, b) => a - b)
        : [];
    return {
      id: course.id,
      name: course.name,
      starts: {
        civilingenjör: startsFor("civilingenjör"),
        master: startsFor("master"),
      },
    };
  });

/** False for a course that only the other kind of programme has in its plans. */
export const isFor = ({ starts }: LaterCourse, reader: Reader) =>
  starts[reader].length > 0;

/** The last time it is given, so that each course has one place however the student chooses. */
export const lastStart = (later: LaterCourse, reader: Reader): Moment =>
  (isFor(later, reader)
    ? later.starts[reader]
    : Object.values(later.starts).flat()
  ).at(-1) ?? 0;

export const sortLater = (later: LaterCourse[], reader: Reader) =>
  [...later].sort(
    (a, b) =>
      lastStart(a, reader) - lastStart(b, reader) ||
      a.name.localeCompare(b.name)
  );

export const termAt = (moment: Moment) =>
  (Math.floor(moment / 2) + 7) as MasterProgramTerm;

/** True when it can still be taken once a course that ends then is done. Side by side in one period is not after. */
export const comesAfter = (
  later: LaterCourse,
  reader: Reader,
  end: Moment
): boolean => isFor(later, reader) && lastStart(later, reader) > end;

export const countAfter = (
  later: LaterCourse[],
  reader: Reader,
  end: Moment
): number => later.filter((one) => comesAfter(one, reader, end)).length;

/** The end of the sentence "Taken in term 7, …". */
export function sayAfter(count: number, all: number): string {
  if (all === 1) {
    return count === 1 ? "it comes after" : "it doesn’t come after";
  }
  if (count === 0) {
    return all === 2
      ? "neither comes after it"
      : `none of the ${all} comes after it`;
  }
  return count === all
    ? `${all === 2 ? "both" : `all ${all}`} come after it`
    : `${count} of the ${all} ${count === 1 ? "comes" : "come"} after it`;
}

/** And for a course with one time only, where some of them are given too early. */
export function sayGiven(count: number, all: number): string {
  if (count === 0) {
    return all === 1
      ? "but not after it"
      : `but ${all === 2 ? "neither" : "none"} is given after it`;
  }
  return `${count} ${count === 1 ? "is" : "are"} given after it`;
}

/** Who names this course as something to know before: "They all name", "2 of them name". */
export function sayNaming(count: number, all: number): string {
  if (count === 1) {
    return all === 1 ? "It names" : "One of them names";
  }
  if (count < all) {
    return `${count} of them name`;
  }
  return count === 2 ? "Both name" : "They all name";
}

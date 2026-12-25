import type { MasterProgramTerm } from "@/lib/profile-constants";
import type { Course, Programme } from "@/types/course";

const inTerms = (terms: number[]) =>
  `${terms.length > 1 ? "terms" : "term"} ${terms.join(" and ")}`;

/**
 * What follows a course's code when it stands in a term it isn't for. The university may well give it then, to others:
 * only when no programme has it in that term do the words say that it isn't given. Without a programme the terms are an
 * engineer's, see `offeringsFor`.
 */
export function describeNotGiven(
  course: Pick<Course, "inProgrammes"> | undefined,
  { givenIn, term }: { givenIn: MasterProgramTerm[]; term: MasterProgramTerm },
  {
    name,
    programme,
    whose,
  }: {
    /** The number the student knows a term by. */
    name: (term: MasterProgramTerm) => number;
    programme: Pick<Programme, "code" | "kind"> | null | undefined;
    whose: "this" | "your";
  }
): string {
  const when = `in ${inTerms(givenIn.map(name))}`;
  const not = `, not term ${name(term)}`;
  const rows = course?.inProgrammes ?? [];
  if (!rows.some((row) => row.term === term)) {
    return `is given ${when}${not}`;
  }
  return programme && rows.some(({ code }) => code === programme.code)
    ? `is in ${whose} programme’s plan ${when}${not}`
    : `is given ${when} for ${programme?.kind === "master" ? "master’s" : "civilingenjör"} programmes${not}`;
}

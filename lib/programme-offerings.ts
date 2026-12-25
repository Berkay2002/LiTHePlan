import type { Course, Offering } from "@/types/course";

const isMaster = (code: string) => code.startsWith("6M");

/**
 * When a student of this programme can take the course. A course can stand in term 9 for master's students and only in
 * term 7 for engineers, so the programme's own plan decides, then the plans of the same kind of programme.
 * Without a programme, or for a course no plan of that kind has, every offering counts.
 */
export function offeringsFor(
  course: Pick<Course, "inProgrammes" | "offerings">,
  programme: string | null | undefined
): Offering[] {
  const offerings = course.offerings ?? [];
  if (!programme) {
    return offerings;
  }
  const rows = course.inProgrammes ?? [];
  const own = rows.filter(({ code }) => code === programme);
  const alike = rows.filter(
    ({ code }) => isMaster(code) === isMaster(programme)
  );
  const terms = new Set((own.length > 0 ? own : alike).map(({ term }) => term));
  const given = offerings.filter(({ term }) => terms.has(term));
  return given.length > 0 ? given : offerings;
}

import type { MasterProgramTerm } from "@/lib/profile-constants";
import type { Programme } from "@/types/course";

/** The student's own number for a term. A master's programme's terms 1, 2, 3 are stored as 7, 8, 9. */
export const termNumber = (
  term: MasterProgramTerm,
  kind: Programme["kind"]
): number => (kind === "master" ? term - 6 : term);

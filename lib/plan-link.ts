import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";

/** A plan reduced to what identifies it: course codes per term. */
export type PlanCodes = Record<MasterProgramTerm, string[]>;

const COURSE_CODE = /^[A-Z0-9]{4,8}$/;
const MAX_COURSES = 60;

export const emptyPlanCodes = (): PlanCodes => ({ 7: [], 8: [], 9: [] });

/**
 * Writes a plan as a path segment, e.g. `7-TDDE01-TSBK07_8-TNM067`.
 * The link carries the whole plan, so sharing needs neither a database nor an account.
 */
export function encodePlan(codes: PlanCodes): string {
  return MASTER_PROGRAM_TERMS.filter((term) => codes[term].length > 0)
    .map((term) => [term, ...codes[term]].join("-"))
    .join("_");
}

/** Reads a path segment written by `encodePlan`; null when it isn't one. */
export function decodePlan(segment: string): PlanCodes | null {
  const codes = emptyPlanCodes();
  const seen = new Set<string>();

  for (const part of segment.split("_")) {
    const [termText, ...ids] = part.split("-");
    const term = MASTER_PROGRAM_TERMS.find((value) => `${value}` === termText);
    if (!term || codes[term].length > 0 || ids.length === 0) {
      return null;
    }
    for (const id of ids) {
      if (!COURSE_CODE.test(id) || seen.has(id) || seen.size >= MAX_COURSES) {
        return null;
      }
      seen.add(id);
      codes[term].push(id);
    }
  }

  return codes;
}

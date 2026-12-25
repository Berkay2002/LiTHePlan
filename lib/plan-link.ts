import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import type { StudyPeriod } from "@/lib/term-plan-schedule";
import type { Course, Offering } from "@/types/course";
import type { StudentProfileTerms } from "@/types/profile";

/** A plan reduced to what identifies it: course codes per term. "TEAE01.1" is the occasion that starts in period 1. */
export type PlanCodes = Record<MasterProgramTerm, string[]>;

export interface LinkedCourse {
  id: string;
  /** Only when the course is given more than once in that term: the period its occasion starts in. */
  startsIn?: StudyPeriod;
}

export interface LinkedPlan {
  /** False when some of the address couldn't be read: cut off, mistyped or tampered with. */
  complete: boolean;
  programme: string | null;
  terms: Record<MasterProgramTerm, LinkedCourse[]>;
}

/** All codes of LiU have six characters. A shorter one has lost its end, and is no course that has closed. */
const COURSE = /^([A-Z]{3}[A-Z0-9]{2}[0-9])(?:\.([12]))?$/;
const PROGRAMME = /^6[A-Z]{4}$/;
/** What a chat program can leave at the end of an address. */
const TRAILING = /[^A-Z0-9]+$/;
const MAX_COURSES = 60;
const MAX_LENGTH = 1000;

export const emptyPlanCodes = (): PlanCodes => ({ 7: [], 8: [], 9: [] });

const startsIn = ({ periods }: Offering): StudyPeriod => (periods[1] ? 1 : 2);

/** The codes of a plan, with the occasion where a course has several in its term: the first one listed is the chosen one. */
export function codesOf(terms: StudentProfileTerms): PlanCodes {
  const codes = emptyPlanCodes();
  for (const term of MASTER_PROGRAM_TERMS) {
    codes[term] = terms[term].map(({ id, offerings = [] }) => {
      const here = offerings.filter((offering) => offering.term === term);
      return here.length > 1 ? `${id}.${startsIn(here[0])}` : id;
    });
  }
  return codes;
}

/** The course with the wanted occasion first, which is the one the schedule uses. */
export function withOccasion<TCourse extends Course>(
  course: TCourse,
  term: MasterProgramTerm,
  period: StudyPeriod | undefined
): TCourse {
  const chosen = course.offerings?.find(
    (offering) => offering.term === term && startsIn(offering) === period
  );
  return chosen
    ? {
        ...course,
        offerings: [
          chosen,
          ...(course.offerings ?? []).filter((other) => other !== chosen),
        ],
      }
    : course;
}

/**
 * Writes a plan as a path segment, e.g. `6CDDD_7-TDDE01-TSBK07_8-TNM067`.
 * The link carries the whole plan, so sharing needs neither a database nor an account.
 */
export function encodePlan(codes: PlanCodes, programme?: string | null) {
  const terms = MASTER_PROGRAM_TERMS.filter(
    (term) => codes[term].length > 0
  ).map((term) => [term, ...codes[term]].join("-"));
  return [...(programme ? [programme] : []), ...terms].join("_");
}

/** Reads as much as it can of a segment written by `encodePlan`; null when there is no course in it. */
export function readPlanLink(segment: string): LinkedPlan | null {
  const plan: LinkedPlan = {
    complete: segment.length <= MAX_LENGTH,
    programme: null,
    terms: { 7: [], 8: [], 9: [] },
  };
  const seen = new Set<string>();

  const text = segment.slice(0, MAX_LENGTH).toUpperCase().replace(TRAILING, "");
  for (const part of text.split("_")) {
    if (PROGRAMME.test(part)) {
      plan.programme ??= part;
      continue;
    }
    const [termText, ...codes] = part.split("-");
    const term = MASTER_PROGRAM_TERMS.find((value) => `${value}` === termText);
    if (!term) {
      plan.complete = false;
      continue;
    }
    for (const code of codes) {
      const [, id, period] = COURSE.exec(code) ?? [];
      if (!id || seen.has(id) || seen.size >= MAX_COURSES) {
        plan.complete = false;
        continue;
      }
      seen.add(id);
      plan.terms[term].push(
        period ? { id, startsIn: Number(period) as StudyPeriod } : { id }
      );
    }
  }

  return seen.size > 0 ? plan : null;
}

import "server-only";

import removed from "@/data/removed-courses.json";
import { catalogue, listedById } from "@/lib/catalogue";
import { todaysCourse } from "@/lib/course-occasions";
import { forProgramme } from "@/lib/course-query";
import { findPlanChanges, type PlanChange } from "@/lib/plan-changes";
import { readPlanLink, withOccasion } from "@/lib/plan-link";
import { parseSavedPlan } from "@/lib/plan-store";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import type { SavedPlanRow } from "@/lib/saved-plan";
import type { Programme, RemovedCourse } from "@/types/course";
import { createEmptyTerms, type StudentProfileTerms } from "@/types/profile";

/** A course in the plan that the list doesn't have today. */
export interface GoneCourse {
  id: string;
  name: string | null;
  reason: string | null;
  replacedBy: string | null;
  term: MasterProgramTerm;
}

/** What the page that opens a shared plan shows, whichever kind of link it came from. */
export interface SharedPlan {
  /** What is different today from when the plan was saved. Always empty for a link, which holds only codes. */
  changes: PlanChange[];
  /** False when a part of the link couldn't be read. */
  complete: boolean;
  gone: GoneCourse[];
  name: string | null;
  programme: Programme | null;
  /** YYYY-MM-DD, for a plan from the database. */
  savedOn: string | null;
  terms: StudentProfileTerms;
}

const removedById = new Map(
  (removed as RemovedCourse[]).map((course) => [course.code, course])
);

const describeGone = (
  id: string,
  term: MasterProgramTerm,
  savedName?: string
): GoneCourse => {
  const known = removedById.get(id);
  return {
    id,
    name: known?.name ?? savedName?.slice(0, 120) ?? null,
    reason: known?.reason ?? null,
    replacedBy: known?.replacedBy ?? null,
    term,
  };
};

/** The plan in a link like /profile/6CDDD_7-TDDE01_8-TSBK07, or null when there is none in it. */
export function planFromLink(segment: string): SharedPlan | null {
  const link = readPlanLink(segment);
  if (!link) {
    return null;
  }
  const programme =
    catalogue.programmes.find(({ code }) => code === link.programme) ?? null;
  const terms = createEmptyTerms();
  const gone: GoneCourse[] = [];
  for (const term of MASTER_PROGRAM_TERMS) {
    for (const { id, startsIn } of link.terms[term]) {
      const course = listedById.get(id);
      if (course) {
        terms[term].push(
          withOccasion(
            // Without a programme in the link nobody knows which terms are the sender's own
            programme ? forProgramme(course, programme.code) : course,
            term,
            startsIn
          )
        );
      } else {
        gone.push(describeGone(id, term));
      }
    }
  }
  return {
    changes: [],
    complete: link.complete,
    gone,
    name: null,
    programme,
    savedOn: null,
    terms,
  };
}

const MAX_NAME = 80;

const shorten = (name: string) =>
  name.length > MAX_NAME
    ? `${name.slice(0, name.lastIndexOf(" ", MAX_NAME) + 1 || MAX_NAME).trim()}…`
    : name;

/** Names the site gave by itself: they say nothing about the plan. */
const DEFAULT_NAME = /^my (master.s plan|course (profile|plan))$/i;

/** A plan saved in the database by any earlier version, with today's facts about its courses. Null when it can't be read. */
export function planFromRow(row: SavedPlanRow): SharedPlan | null {
  try {
    return readRow(row);
  } catch {
    // Anyone with an account can write anything in their own row
    return null;
  }
}

function readRow(row: SavedPlanRow): SharedPlan {
  const saved = parseSavedPlan(JSON.stringify(row.profile_data));
  const terms = createEmptyTerms();
  const gone: GoneCourse[] = [];
  const seen = new Set<string>();
  for (const term of MASTER_PROGRAM_TERMS) {
    // Cut to what a plan can hold.
    for (const course of saved.terms[term].slice(0, 30)) {
      const id = course.id.slice(0, 12);
      if (seen.has(id)) {
        continue;
      }
      seen.add(id);
      const today = todaysCourse(course, term, listedById);
      if (today) {
        terms[term].push(today);
      } else {
        gone.push(
          describeGone(
            id,
            term,
            typeof course.name === "string" ? course.name : undefined
          )
        );
      }
    }
  }
  const name = shorten(row.name?.trim() ?? "");
  return {
    changes: findPlanChanges(saved, listedById),
    complete: true,
    gone,
    name: name && !DEFAULT_NAME.test(name) ? name : null,
    programme: null,
    savedOn: row.updated_at?.slice(0, 10) ?? null,
    terms,
  };
}

import "server-only";

import removed from "@/data/removed-courses.json";
import { catalogue, getListedCourse } from "@/lib/catalogue";
import { forProgramme } from "@/lib/course-query";
import { describeChanges } from "@/lib/plan-changes";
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
  changes: string[];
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
      const course = getListedCourse(id);
      if (course) {
        terms[term].push(
          withOccasion(
            forProgramme(course, programme?.code ?? null),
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

/** Names the site gave by itself: they say nothing about the plan. */
const DEFAULT_NAME = /^my (master.s plan|course (profile|plan))$/i;

/** A plan saved in the database by any earlier version, with today's facts about its courses. Null when it can't be read. */
export function planFromRow(row: SavedPlanRow): SharedPlan | null {
  let saved: ReturnType<typeof parseSavedPlan>["terms"];
  try {
    saved = parseSavedPlan(JSON.stringify(row.profile_data)).terms;
  } catch {
    return null;
  }
  const terms = createEmptyTerms();
  const gone: GoneCourse[] = [];
  const changes: string[] = [];
  const seen = new Set<string>();
  for (const term of MASTER_PROGRAM_TERMS) {
    // Anyone with an account can write anything in their own row, so it is cut to what a plan can hold.
    for (const course of saved[term].slice(0, 30)) {
      const id = course.id.slice(0, 12);
      if (seen.has(id)) {
        continue;
      }
      seen.add(id);
      const today = getListedCourse(id);
      if (today) {
        terms[term].push(today);
        const change = describeChanges(course, today);
        if (change) {
          changes.push(change);
        }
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
  const name = row.name?.trim().slice(0, 80);
  return {
    changes,
    complete: true,
    gone,
    name: name && !DEFAULT_NAME.test(name) ? name : null,
    programme: null,
    savedOn: row.updated_at?.slice(0, 10) ?? null,
    terms,
  };
}

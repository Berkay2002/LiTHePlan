import { todaysCourse } from "@/lib/course-occasions";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import { withEvaluatedProfileMetadata } from "@/lib/profile-evaluation";
import type { Course } from "@/types/course";
import {
  createEmptyProfile,
  createEmptyTerms,
  type StudentProfile,
} from "@/types/profile";

/** Unchanged since the first version, so plans that guests saved years ago still open. */
export const PLAN_STORAGE_KEY = "student_profile";
/** An unreadable plan is moved here instead of being overwritten. */
export const PLAN_BACKUP_KEY = "student_profile_unreadable";

export interface PlanSnapshot {
  plan: StudentProfile;
  /** False when the browser refused to save, so the page can say so. */
  saved: boolean;
  /** Something saved here couldn't be read. All of it is kept under PLAN_BACKUP_KEY. */
  unreadable?: boolean;
}

/** For a plan saved without an id. Always the same one: a new id at each reading would be a new plan each time. */
const NO_ID = "saved-without-id";

type PlanStorage = Pick<Storage, "getItem" | "removeItem" | "setItem">;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isSavedCourse = (value: unknown): value is Course =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.credits === "number";

/** Plans saved in autumn 2025 (28 September to 1 November) hold the database's 0.5 and 1 instead of "50%" and "100%". */
const withPaceAsText = (course: Course): Course =>
  typeof course.pace === "number"
    ? { ...course, pace: course.pace === 1 ? "100%" : "50%" }
    : course;

/** Reads what any earlier version of the site has saved. Throws when it isn't a plan at all. */
export function parseSavedPlan(text: string): StudentProfile {
  const saved: unknown = JSON.parse(text);
  if (!(isRecord(saved) && isRecord(saved.terms))) {
    throw new Error("Saved plan has no terms");
  }

  const fallback = createEmptyProfile();
  const terms = createEmptyTerms();
  for (const term of MASTER_PROGRAM_TERMS) {
    const courses = saved.terms[term];
    terms[term] = Array.isArray(courses)
      ? courses.filter(isSavedCourse).map(withPaceAsText)
      : [];
  }

  const readDate = (value: unknown, otherwise: Date) => {
    const date = new Date(typeof value === "string" ? value : Number.NaN);
    return Number.isNaN(date.getTime()) ? otherwise : date;
  };

  return withEvaluatedProfileMetadata({
    ...fallback,
    created_at: readDate(saved.created_at, fallback.created_at),
    id: typeof saved.id === "string" ? saved.id : NO_ID,
    name: typeof saved.name === "string" ? saved.name : fallback.name,
    terms,
    updated_at: readDate(saved.updated_at, fallback.updated_at),
  });
}

const countSaved = (text: string): number => {
  const { terms } = JSON.parse(text) as { terms: Record<string, unknown> };
  return MASTER_PROGRAM_TERMS.reduce((sum, term) => {
    const courses = terms[term];
    return sum + (Array.isArray(courses) ? courses.length : 0);
  }, 0);
};

const countCourses = ({ terms }: StudentProfile): number =>
  MASTER_PROGRAM_TERMS.reduce((sum, term) => sum + terms[term].length, 0);

const isEmpty = (plan: StudentProfile) => countCourses(plan) === 0;

/** Both empty, or the same text. */
const isSamePlan = (one: StudentProfile, other: StudentProfile): boolean =>
  (isEmpty(one) && isEmpty(other)) ||
  JSON.stringify(one) === JSON.stringify(other);

/** False when some course in the saved text couldn't be read, so that the text holds more than the plan made from it. */
export const readsWhole = (text: string): boolean =>
  countCourses(parseSavedPlan(text)) === countSaved(text);

export function createPlanStore(getStorage: () => PlanStorage) {
  let snapshot: PlanSnapshot | null = null;
  /** What was stored when the browser began to refuse this tab's plan. */
  let refusedOver: string | null = null;
  const listeners = new Set<() => void>();

  const publish = (next: PlanSnapshot) => {
    snapshot = next;
    for (const listener of listeners) {
      listener();
    }
  };

  const keepBackup = (text: string) => {
    try {
      getStorage().setItem(PLAN_BACKUP_KEY, text);
    } catch {
      // Nothing more can be done: the browser refuses to store anything.
    }
  };

  const read = (): PlanSnapshot => {
    let text: string | null = null;
    try {
      text = getStorage().getItem(PLAN_STORAGE_KEY);
      if (!text) {
        return { plan: createEmptyProfile(), saved: true };
      }
      const plan = parseSavedPlan(text);
      if (countCourses(plan) < countSaved(text)) {
        keepBackup(text);
        return { plan, saved: true, unreadable: true };
      }
      return { plan, saved: true };
    } catch {
      if (!text) {
        return { plan: createEmptyProfile(), saved: false };
      }
      keepBackup(text);
      return { plan: createEmptyProfile(), saved: true, unreadable: true };
    }
  };

  const getSnapshot = (): PlanSnapshot => {
    snapshot ??= read();
    return snapshot;
  };

  /** Undefined when the browser doesn't answer. */
  const readText = (): string | null | undefined => {
    try {
      return getStorage().getItem(PLAN_STORAGE_KEY);
    } catch {
      return;
    }
  };

  const store = (plan: StudentProfile): boolean => {
    const stored = readText();
    const wasRefused = snapshot?.saved === false;
    if (wasRefused && stored !== refusedOver) {
      // Another tab has stored a plan that this one has never shown: not this tab's to replace
      return false;
    }
    try {
      getStorage().setItem(PLAN_STORAGE_KEY, JSON.stringify(plan));
      return true;
    } catch {
      refusedOver = stored ?? null;
      return false;
    }
  };

  const write = (plan: StudentProfile) => {
    const saved = isStored(plan) || store(plan);
    publish({ plan, saved });
  };

  const isStored = (plan: StudentProfile): boolean =>
    readText() === JSON.stringify(plan);

  return {
    getSnapshot,

    /**
     * Takes the plan out of this browser. The next one is a new plan, with an id of its own.
     * Returns the way back to exactly this plan, saved or not. False when there is no room for it any more.
     */
    forget(): () => boolean {
      const shown = getSnapshot();
      const text = readText();
      const refusedBefore = refusedOver;
      try {
        getStorage().removeItem(PLAN_STORAGE_KEY);
        getStorage().removeItem(PLAN_BACKUP_KEY);
      } catch {
        // A browser that refuses to remove has refused to store as well.
      }
      publish({ plan: createEmptyProfile(), saved: true });
      return () => {
        let isBack = true;
        try {
          if (text) {
            getStorage().setItem(PLAN_STORAGE_KEY, text);
          }
        } catch {
          isBack = false;
        }
        refusedOver = isBack ? refusedBefore : (readText() ?? null);
        publish({ ...shown, saved: shown.saved && isBack });
        return isBack;
      };
    },

    /** Takes over what another tab has saved since this one last looked. */
    refresh() {
      const { plan, saved } = getSnapshot();
      if (!saved || isStored(plan)) {
        return;
      }
      const newest = read();
      // An empty plan is only stored once something has been put in it, and gets a new id each time it is read
      if (newest.saved && !isSamePlan(newest.plan, plan)) {
        publish(newest);
      }
    },

    /** Re-reads the storage; for when another tab has changed the plan. */
    reload() {
      const { plan, saved } = getSnapshot();
      const newest = read();
      // A plan the browser refused to save is nowhere else. It only goes when the other tab has cleared the browser
      if (saved || readText() === null || isSamePlan(newest.plan, plan)) {
        publish(newest);
      }
    },

    /** Puts another plan, with its own id, in this one's place. */
    replace(plan: StudentProfile) {
      if (!(isStored(plan) && getSnapshot().saved)) {
        write(plan);
      }
    },

    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /** Changes the plan. It stays the same plan, with the same id, however much is changed. */
    update(change: (plan: StudentProfile) => StudentProfile) {
      // Another tab can have saved a newer plan than this one shows. A plan the browser refused to save lives only here.
      const shown = getSnapshot();
      const newest = shown.saved ? read() : shown;
      const before = newest.saved ? newest.plan : shown.plan;
      write({ ...change(before), id: before.id });
    },
  };
}

export type PlanStore = ReturnType<typeof createPlanStore>;

/** Replaces each saved course with today's facts; courses the catalogue no longer has keep what was saved. */
export function refreshPlan(
  plan: StudentProfile,
  catalogue: ReadonlyMap<string, Course>
): StudentProfile {
  const terms = createEmptyTerms();
  for (const term of MASTER_PROGRAM_TERMS as readonly MasterProgramTerm[]) {
    terms[term] = plan.terms[term].map(
      (course) => todaysCourse(course, term, catalogue) ?? course
    );
  }
  return withEvaluatedProfileMetadata({ ...plan, terms });
}

"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { forProgramme } from "@/lib/course-query";
import { DEMO_PLANS } from "@/lib/demo-plans";
import { findPlanIssues, type PlanIssue } from "@/lib/plan-checks";
import type { PlanCodes } from "@/lib/plan-link";
import {
  createPlanStore,
  PLAN_STORAGE_KEY,
  type PlanStore,
  refreshPlan,
} from "@/lib/plan-store";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import {
  evaluateProfile,
  type ProfileEvaluation,
} from "@/lib/profile-evaluation";
import {
  planCourseProfileAdd,
  planCourseProfileAddAfterConflictResolution,
} from "@/lib/profile-planning-command";
import {
  addCourseToProfile,
  clearProfile,
  clearTermInProfile,
  getCourseTermInProfile,
  isCourseInProfile,
  moveCourseInProfile,
  removeCourseFromProfile,
} from "@/lib/profile-utils";
import type { Course, ListedCourse } from "@/types/course";
import type { StudentProfile } from "@/types/profile";

/** A question the student has to answer before a course can be added. */
export type PlanQuestion =
  | {
      course: Course;
      excludedBy: Course[];
      type: "excluded";
      wantedTerm?: MasterProgramTerm;
    }
  | {
      course: Course;
      /** Excluded courses the student has already agreed to take out. */
      replacing: Course[];
      terms: MasterProgramTerm[];
      type: "choose-term";
    };

export interface PlanContextValue {
  /** Adds at once, or sets `question` when the student has to choose. Pass a term to skip that choice. */
  add: (course: Course, term?: MasterProgramTerm) => void;
  answer: {
    cancel: () => void;
    chooseTerm: (term: MasterProgramTerm) => void;
    /** Takes out the excluded courses and adds the new one, as one change. */
    replace: () => void;
  };
  clear: (term?: MasterProgramTerm) => void;
  /** Every course by code, or null until the list has arrived. */
  courses: ReadonlyMap<string, ListedCourse> | null;
  coursesFailed: boolean;
  evaluation: ProfileEvaluation;
  issues: PlanIssue[];
  move: (courseId: string, to: MasterProgramTerm) => void;
  /** Null until the browser has read what is saved. */
  plan: StudentProfile | null;
  /** The student's programme code, remembered in this browser. */
  programme: string | null;
  question: PlanQuestion | null;
  remove: (courseId: string) => void;
  retryCourses: () => void;
  /** False when the browser refused to save. */
  saved: boolean;
  setProgramme: (code: string | null) => void;
  termOf: (courseId: string) => MasterProgramTerm | null;
  /** Takes back the latest change, if there is one. */
  undo: (() => void) | null;
}

const PlanContext = createContext<PlanContextValue | null>(null);

const PROGRAMME_STORAGE_KEY = "litheplan-programme";

let browserStore: PlanStore | undefined;

const createMemoryStorage = () => {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    removeItem: (key: string) => items.delete(key),
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
  };
};

const readDemo = (): PlanCodes | undefined =>
  DEMO_PLANS[new URLSearchParams(window.location.search).get("demo") ?? ""];

const getBrowserStore = (): PlanStore => {
  if (!browserStore) {
    const memory = readDemo() ? createMemoryStorage() : null;
    browserStore = createPlanStore(() => memory ?? window.localStorage);
  }
  return browserStore;
};

const subscribeToPlan = (listener: () => void) =>
  getBrowserStore().subscribe(listener);
const getPlanSnapshot = () => getBrowserStore().getSnapshot();
const getServerSnapshot = () => null;

const EMPTY_PLAN: StudentProfile = {
  created_at: new Date(0),
  id: "",
  metadata: { advanced_credits: 0, is_valid: true, total_credits: 0 },
  name: "",
  terms: { 7: [], 8: [], 9: [] },
  updated_at: new Date(0),
};

export function PlanProvider({ children }: { children: ReactNode }) {
  const snapshot = useSyncExternalStore(
    subscribeToPlan,
    getPlanSnapshot,
    getServerSnapshot
  );
  const [allCourses, setAllCourses] = useState<ListedCourse[] | null>(null);
  const [programme, setProgrammeState] = useState<string | null>(null);
  const courses = useMemo(
    () =>
      allCourses &&
      new Map(
        allCourses.map((course) => [course.id, forProgramme(course, programme)])
      ),
    [allCourses, programme]
  );
  const [coursesFailed, setCoursesFailed] = useState(false);
  const [question, setQuestion] = useState<PlanQuestion | null>(null);
  const [previous, setPrevious] = useState<StudentProfile | null>(null);

  const loadCourses = useCallback(async () => {
    setCoursesFailed(false);
    try {
      const response = await fetch("/courses.json");
      if (!response.ok) {
        throw new Error(`Course list answered ${response.status}`);
      }
      const list: ListedCourse[] = await response.json();
      const catalogue = new Map(list.map((course) => [course.id, course]));
      const demo = readDemo();
      const store = getBrowserStore();
      if (demo && store.getSnapshot().plan.metadata.total_credits === 0) {
        store.update((plan) =>
          refreshPlan(
            { ...plan, terms: codesToTerms(demo, catalogue) },
            catalogue
          )
        );
      }
      setAllCourses(list);
    } catch {
      setCoursesFailed(true);
    }
  }, []);

  useEffect(() => {
    loadCourses();
    try {
      setProgrammeState(window.localStorage.getItem(PROGRAMME_STORAGE_KEY));
    } catch {
      // Without storage the programme is only remembered while the page is open.
    }
  }, [loadCourses]);

  const setProgramme = useCallback((code: string | null) => {
    setProgrammeState(code);
    try {
      if (code) {
        window.localStorage.setItem(PROGRAMME_STORAGE_KEY, code);
      } else {
        window.localStorage.removeItem(PROGRAMME_STORAGE_KEY);
      }
    } catch {
      // See above.
    }
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === PLAN_STORAGE_KEY || event.key === null) {
        getBrowserStore().reload();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const change = useCallback(
    (next: (plan: StudentProfile) => StudentProfile) => {
      const store = getBrowserStore();
      setPrevious(store.getSnapshot().plan);
      store.update(next);
    },
    []
  );

  const value = useMemo((): PlanContextValue => {
    const saved = snapshot?.plan ?? null;
    const plan = saved && courses ? refreshPlan(saved, courses) : saved;
    const current = plan ?? EMPTY_PLAN;

    const put = (
      course: Course,
      term: MasterProgramTerm,
      without: Course[]
    ) => {
      change((before) => {
        const cleared = without.reduce(
          (result, { id }) => removeCourseFromProfile(result, id),
          before
        );
        return addCourseToProfile(cleared, course, term);
      });
      setQuestion(null);
    };

    const addWithout = (
      course: Course,
      without: Course[],
      wanted?: MasterProgramTerm
    ) => {
      const decision = planCourseProfileAddAfterConflictResolution(course);
      if (wanted && course.term.includes(`${wanted}`)) {
        put(course, wanted, without);
      } else if (decision.type === "ready-to-add") {
        put(course, decision.term, without);
      } else if (decision.type === "term-selection-required") {
        setQuestion({
          course,
          replacing: without,
          terms: decision.availableTerms,
          type: "choose-term",
        });
      }
    };

    return {
      add(course, term) {
        if (!plan || isCourseInProfile(plan, course.id)) {
          return;
        }
        const decision = planCourseProfileAdd(plan, course);
        if (decision.type === "conflict-resolution-required") {
          setQuestion({
            course,
            excludedBy: decision.conflicts.map(
              ({ conflictingCourse }) => conflictingCourse
            ),
            type: "excluded",
            wantedTerm: term,
          });
          return;
        }
        addWithout(course, [], term);
      },
      answer: {
        cancel: () => setQuestion(null),
        chooseTerm(term) {
          if (question?.type === "choose-term") {
            put(question.course, term, question.replacing);
          }
        },
        replace() {
          if (question?.type === "excluded") {
            addWithout(
              question.course,
              question.excludedBy,
              question.wantedTerm
            );
          }
        },
      },
      clear: (term) =>
        change((before) =>
          term ? clearTermInProfile(before, term) : clearProfile(before)
        ),
      courses,
      coursesFailed,
      evaluation: evaluateProfile(current),
      issues: plan && courses ? findPlanIssues(plan, courses) : [],
      move(courseId, to) {
        const from = getCourseTermInProfile(current, courseId);
        if (from && from !== to) {
          change((before) => moveCourseInProfile(before, courseId, from, to));
        }
      },
      plan,
      programme,
      question,
      remove: (courseId) =>
        change((before) =>
          isCourseInProfile(before, courseId)
            ? removeCourseFromProfile(before, courseId)
            : before
        ),
      retryCourses: loadCourses,
      saved: snapshot?.saved ?? true,
      setProgramme,
      termOf: (courseId) => getCourseTermInProfile(current, courseId),
      undo: previous
        ? () => {
            getBrowserStore().update(() => previous);
            setPrevious(null);
          }
        : null,
    };
  }, [
    snapshot,
    courses,
    coursesFailed,
    question,
    previous,
    change,
    loadCourses,
    programme,
    setProgramme,
  ]);

  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>;
}

const codesToTerms = (
  codes: PlanCodes,
  catalogue: ReadonlyMap<string, Course>
): StudentProfile["terms"] => {
  const terms: StudentProfile["terms"] = { 7: [], 8: [], 9: [] };
  for (const term of MASTER_PROGRAM_TERMS) {
    terms[term] = codes[term].flatMap((id) => catalogue.get(id) ?? []);
  }
  return terms;
};

export function usePlan(): PlanContextValue {
  const value = useContext(PlanContext);
  if (!value) {
    throw new Error("usePlan must be used within a PlanProvider");
  }
  return value;
}

"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { getBrowserStore, getDemoPlan } from "@/lib/browser-plan-store";
import { occasionsIn, termsOf } from "@/lib/course-occasions";
import { forProgramme } from "@/lib/course-query";
import { findPlanChanges, type PlanChange } from "@/lib/plan-changes";
import { findPlanIssues, type PlanIssue } from "@/lib/plan-checks";
import type { PlanCodes } from "@/lib/plan-link";
import { PLAN_STORAGE_KEY, refreshPlan } from "@/lib/plan-store";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import {
  evaluateProfile,
  type ProfileEvaluation,
  withEvaluatedProfileMetadata,
} from "@/lib/profile-evaluation";
import { planCourseProfileAdd } from "@/lib/profile-planning-command";
import {
  addCourseToProfile,
  clearProfile,
  clearTermInProfile,
  getCourseTermInProfile,
  isCourseInProfile,
  removeCourseFromProfile,
} from "@/lib/profile-utils";
import { kindOf, termNumber } from "@/lib/term-names";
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
      /** Where it can stand. A course given twice in a term (`occasionsIn`) is asked about even when there is only one. */
      terms: MasterProgramTerm[];
      type: "choose-term";
    };

export interface PlanContextValue {
  /** Writes today's credits, levels and times into the saved plan: the student has read `changes`. */
  acceptChanges: () => void;
  /**
   * Adds at once, or sets `question` when the student has to choose. Pass a term to skip that choice,
   * and `isChosen` when `course` comes from `occasionsIn`, so that its time isn't asked for either.
   */
  add: (course: Course, term?: MasterProgramTerm, isChosen?: boolean) => void;
  answer: {
    cancel: () => void;
    /** Pass the course from `occasionsIn` when it is given twice in that term. */
    chooseTerm: (term: MasterProgramTerm, occasion?: Course) => void;
    /** Takes out the excluded courses and adds the new one, as one change. */
    replace: () => void;
  };
  /** What the university has changed since the student saved these courses. The plan already counts with today's facts. */
  changes: PlanChange[];
  clear: (term?: MasterProgramTerm) => void;
  /** Every course by code, or null until the list has arrived. Nobody fetches it before it is needed. */
  courses: ReadonlyMap<string, ListedCourse> | null;
  coursesFailed: boolean;
  evaluation: ProfileEvaluation;
  issues: PlanIssue[];
  /** `occasion`, from `occasionsIn`, moves it to that time; it may be in the same term. */
  move: (courseId: string, to: MasterProgramTerm, occasion?: Course) => void;
  /** Fetches the list, once. `useCourses` and `useFreshPlan` do it for a page. */
  needCourses: () => void;
  /** Null until the browser has read what is saved. */
  plan: StudentProfile | null;
  /** The student's programme code, remembered in this browser. */
  programme: string | null;
  question: PlanQuestion | null;
  remove: (courseId: string) => void;
  /** Puts a whole plan in place of the student's own. No message and no `undo`: the page that does it has its own. */
  replaceAll: (terms: StudentProfile["terms"]) => void;
  retryCourses: () => void;
  /** False when the browser refused to save. */
  saved: boolean;
  setProgramme: (code: string | null) => void;
  /** The student's own number for a term: 1, 2, 3 in a master's programme. */
  termNumber: (term: MasterProgramTerm) => number;
  termOf: (courseId: string) => MasterProgramTerm | null;
  /** Takes back the latest change, if there is one. */
  undo: (() => void) | null;
  /** Something saved here couldn't be read; the browser keeps it as it was, beside the plan. */
  unreadable: boolean;
}

declare global {
  interface Window {
    /** The course list, sent for before this script was here; see `EarlyChoice`. */
    earlyCourses?: Promise<Response>;
  }
}

const PlanContext = createContext<PlanContextValue | null>(null);

const PROGRAMME_STORAGE_KEY = "litheplan-programme";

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
  // A saved course can stand in a term, or at a time, that isn't the programme's own: it keeps that, so it needs them all.
  const everyCourse = useMemo(
    () =>
      allCourses && new Map(allCourses.map((course) => [course.id, course])),
    [allCourses]
  );
  const [coursesFailed, setCoursesFailed] = useState(false);
  const [question, setQuestion] = useState<PlanQuestion | null>(null);
  const [lastChange, setLastChange] = useState<{
    after: StudentProfile;
    before: StudentProfile;
  } | null>(null);

  const isAsked = useRef(false);
  const loadCourses = useCallback(async () => {
    isAsked.current = true;
    setCoursesFailed(false);
    try {
      const early = window.earlyCourses;
      window.earlyCourses = undefined;
      const response = await (early ?? fetch("/courses.json"));
      if (!response.ok) {
        throw new Error(`Course list answered ${response.status}`);
      }
      const list: ListedCourse[] = await response.json();
      const catalogue = new Map(list.map((course) => [course.id, course]));
      const demo = getDemoPlan();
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
      isAsked.current = false;
      setCoursesFailed(true);
    }
  }, []);
  const needCourses = useCallback(() => {
    if (!isAsked.current) {
      loadCourses();
    }
  }, [loadCourses]);

  useEffect(() => {
    if (getDemoPlan()) {
      needCourses();
    }
    try {
      setProgrammeState(window.localStorage.getItem(PROGRAMME_STORAGE_KEY));
    } catch {
      // Without storage the programme is only remembered while the page is open.
    }
  }, [needCourses]);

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
      // Another tab can have changed the plan: undo takes back this change, not that one
      store.refresh();
      const before = store.getSnapshot().plan;
      store.update(next);
      setLastChange({ after: store.getSnapshot().plan, before });
    },
    []
  );

  const value = useMemo((): PlanContextValue => {
    // A sample plan is codes until the list is there: until then it isn't read, not empty.
    const isWaitingForDemo =
      !(everyCourse || coursesFailed) &&
      snapshot?.plan.metadata.total_credits === 0 &&
      getDemoPlan() !== null;
    const saved = isWaitingForDemo ? null : (snapshot?.plan ?? null);
    const plan = saved && everyCourse ? refreshPlan(saved, everyCourse) : saved;
    const current = plan ?? EMPTY_PLAN;

    const put = (
      course: Course,
      term: MasterProgramTerm,
      without: Course[]
    ) => {
      change((before) => {
        const cleared = without.reduce(takeOut, before);
        return isCourseInProfile(cleared, course.id)
          ? cleared
          : addCourseToProfile(cleared, course, term);
      });
      setQuestion(null);
    };

    const addWithout = (
      course: Course,
      without: Course[],
      wanted?: MasterProgramTerm,
      isChosen?: boolean
    ) => {
      const given = termsOf(course);
      const terms = wanted && given.includes(wanted) ? [wanted] : given;
      const [first] = terms;
      if (
        first &&
        terms.length === 1 &&
        (isChosen || occasionsIn(course, first).length === 1)
      ) {
        put(course, first, without);
      } else if (first) {
        setQuestion({ course, replacing: without, terms, type: "choose-term" });
      }
    };

    return {
      acceptChanges() {
        if (everyCourse) {
          change((before) => refreshPlan(before, everyCourse));
        }
      },
      add(course, term, isChosen) {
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
        addWithout(course, [], term, isChosen);
      },
      answer: {
        cancel: () => setQuestion(null),
        chooseTerm(term, occasion) {
          if (question?.type === "choose-term") {
            put(occasion ?? question.course, term, question.replacing);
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
      changes: saved && everyCourse ? findPlanChanges(saved, everyCourse) : [],
      clear: (term) =>
        change((before) =>
          term ? clearTermInProfile(before, term) : clearProfile(before)
        ),
      courses,
      coursesFailed,
      evaluation: evaluateProfile(current),
      issues: plan ? findPlanIssues(plan, courses) : [],
      move(courseId, to, occasion) {
        const from = getCourseTermInProfile(current, courseId);
        const course =
          occasion ??
          courses?.get(courseId) ??
          (from && current.terms[from].find(({ id }) => id === courseId));
        if (
          course &&
          termsOf(course).includes(to) &&
          (occasion || from !== to)
        ) {
          change((before) =>
            addCourseToProfile(takeOut(before, course), course, to)
          );
        }
      },
      needCourses,
      plan,
      programme,
      question,
      remove: (id) => change((before) => takeOut(before, { id })),
      replaceAll(terms) {
        change((before) => withEvaluatedProfileMetadata({ ...before, terms }));
        setLastChange(null);
      },
      retryCourses: loadCourses,
      saved: snapshot?.saved ?? true,
      setProgramme,
      termNumber: (term) => termNumber(term, kindOf(programme)),
      termOf: (courseId) => getCourseTermInProfile(current, courseId),
      // Not when something newer has taken its place, from another tab or from the account
      undo:
        lastChange && lastChange.after === saved
          ? () => {
              // A message can keep this button after another tab has changed the plan.
              const store = getBrowserStore();
              store.refresh();
              if (store.getSnapshot().plan === lastChange.after) {
                store.update(() => lastChange.before);
              }
              setLastChange(null);
            }
          : null,
      unreadable: snapshot?.unreadable ?? false,
    };
  }, [
    snapshot,
    courses,
    everyCourse,
    coursesFailed,
    question,
    lastChange,
    change,
    loadCourses,
    needCourses,
    programme,
    setProgramme,
  ]);

  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>;
}

const takeOut = (plan: StudentProfile, { id }: Pick<Course, "id">) =>
  isCourseInProfile(plan, id) ? removeCourseFromProfile(plan, id) : plan;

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

/** For a page that shows the list, or every open place in the plan. */
export function useCourses(): PlanContextValue {
  const value = usePlan();
  const { needCourses } = value;
  useEffect(needCourses, [needCourses]);
  return value;
}

/** For any other page that shows the plan: with courses in it, it is counted with today's facts and not the saved ones. */
export function useFreshPlan(): PlanContextValue {
  const value = usePlan();
  const { evaluation, needCourses } = value;
  const hasCourses = evaluation.totalCourses > 0;
  useEffect(() => {
    if (hasCourses) {
      needCourses();
    }
  }, [hasCourses, needCourses]);
  return value;
}

import { REPLACED_PLAN_KEY } from "@/lib/plan-backup";
import {
  PLAN_BACKUP_KEY,
  type PlanStore,
  parseSavedPlan,
  readsWhole,
} from "@/lib/plan-store";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import type { Course } from "@/types/course";
import { createEmptyProfile, type StudentProfile } from "@/types/profile";

/*
 * The browser's copy is the working plan; the account is a backup of it and a way to other devices.
 *
 * What keeps a plan from being lost:
 * - Nothing is written before the account's plan has been read.
 * - An update hits only the version that was read. If somebody else has changed it, no row matches.
 * - The link below remembers what browser and account last agreed on. Only when one side has changed since then is
 *   the other brought up to date by itself; otherwise the student is asked.
 * - A plan the browser had no room for lives in one tab, and then so does its link. The stored link always tells of
 *   the stored plan: otherwise an old plan would look like the newer one after a reload.
 * - The plan the student turns down is put aside in the browser.
 */

export interface AccountUser {
  email?: string;
  id: string;
}

export interface AccountRow {
  /** The saved plan as it stands in the database. */
  data: unknown;
  id: string;
  /** Saved on the old site, where every plan can be opened by its link, also after a change. */
  isPublic?: boolean;
  /** Exactly the text the database sent: it goes back in the condition of the next update. */
  updatedAt: string | null;
}

/** The account's side. Every method throws when there is no answer, or when the session is another person's. */
export interface AccountCloud {
  /** Null when a row with that id, or another plan, is already there. */
  insert: (row: {
    id: string;
    plan: StudentProfile;
    userId: string;
  }) => Promise<string | null>;
  /** The newest row: some accounts have several. */
  load: (userId: string) => Promise<AccountRow | null>;
  /** The new `updatedAt`, or null when the row has changed since it was read. */
  update: (
    seen: Pick<AccountRow, "id" | "updatedAt">,
    plan: StudentProfile
  ) => Promise<string | null>;
}

interface AccountPlan {
  id: string;
  isPublic?: boolean;
  plan: StudentProfile;
  text: string;
  updatedAt: string | null;
}

export interface AccountState {
  /** Strangers can open the account's plan through its old link. */
  isPublic: boolean;
  /** The browser had no room for the copy of the plan that was turned down. The same answer again goes on without. */
  noRoomForCopy: boolean;
  /** The student wants to decide later. Nothing is saved to the account until then. */
  postponed: boolean;
  problem: "unreachable" | "unreadable" | null;
  /** Two different plans. `theirs` is null when the account has none yet. */
  question: { mine: StudentProfile; theirs: AccountPlan | null } | null;
  status: "ask" | "loading" | "off" | "problem" | "saved" | "saving";
  /** There are changes here that the account doesn't have. */
  unsaved: boolean;
  user: AccountUser | null;
}

/** What this browser and the account last agreed on. */
interface Link {
  /** The plan both had. */
  base: string;
  /** The browser's plan this is about: another id means another plan, or a lost one. */
  planId: string;
  row: { id: string; updatedAt: string | null } | null;
  /** Sent without an answer, so the account may hold any of them. */
  sent: string[];
  userId: string;
}

export const LINK_KEY = "litheplan-account";
export const PLANS_ASIDE_KEY = "litheplan-plans-aside";
const MAX_PLANS_ASIDE = 5;
const RETRY_MS = [5000, 30_000, 120_000];
/** So many times in a row the account may change between reading and writing before it counts as a fault. */
const MAX_MISSES = 5;
/** A second press sooner than this is the end of a double press, not an answer to what has just been said. */
const DOUBLE_PRESS_MS = 1000;

type LinkStorage = Pick<Storage, "getItem" | "removeItem" | "setItem">;

/**
 * What makes two plans the same: which courses stand in which term, and the chosen time where a course is given twice
 * in a term. Not the facts about them, since old plans hold old ones.
 */
export const planKey = (plan: StudentProfile): string =>
  MASTER_PROGRAM_TERMS.map((term) =>
    plan.terms[term]
      .map(({ id, offerings }) => {
        const times = offerings?.filter((offering) => offering.term === term);
        return times && times.length > 1
          ? `${id}:${JSON.stringify(times[0]?.periods)}`
          : id;
      })
      .sort()
      .join()
  ).join("|");

const EMPTY = planKey(createEmptyProfile());

export interface PlanAside {
  at: string;
  from: "account" | "browser";
  plan: StudentProfile;
}

interface StoredAside extends Omit<PlanAside, "plan"> {
  text: string;
}

const readStoredAside = (storage: LinkStorage): StoredAside[] => {
  try {
    const stored = JSON.parse(storage.getItem(PLANS_ASIDE_KEY) ?? "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
};

export interface PlanDifference {
  both: PlacedCourse[];
  mine: PlacedCourse[];
  theirs: PlacedCourse[];
}

export interface PlacedCourse {
  course: Course;
  term: MasterProgramTerm;
}

/** Two plans side by side: what they share, said once, and what only one of them has. */
export function comparePlans(
  mine: StudentProfile,
  theirs: StudentProfile
): PlanDifference {
  const place = (plan: StudentProfile): PlacedCourse[] =>
    MASTER_PROGRAM_TERMS.flatMap((term) =>
      plan.terms[term].map((course) => ({ course, term }))
    );
  const isIn = (list: PlacedCourse[], { course, term }: PlacedCourse) =>
    list.some((other) => other.course.id === course.id && other.term === term);
  const [here, there] = [place(mine), place(theirs)];
  return {
    both: here.filter((one) => isIn(there, one)),
    mine: here.filter((one) => !isIn(there, one)),
    theirs: there.filter((one) => !isIn(here, one)),
  };
}

/** Also a sixth one: what the student wants back must not push another one out. False when there is no room. */
const putBackAside = (storage: LinkStorage, asides: StoredAside[]): boolean => {
  if (asides.length === 0) {
    return true;
  }
  const others = readStoredAside(storage).filter(
    ({ at }) => !asides.some((aside) => aside.at === at)
  );
  try {
    storage.setItem(
      PLANS_ASIDE_KEY,
      JSON.stringify(
        [...asides, ...others].sort((a, b) => b.at.localeCompare(a.at))
      )
    );
    return true;
  } catch {
    return false;
  }
};

/** Takes one of them away. Returns the way back, which is false when the browser has no room for it any more. */
export const dropPlanAside = (
  storage: LinkStorage,
  at: string
): (() => boolean) => {
  const stored = readStoredAside(storage);
  storage.setItem(
    PLANS_ASIDE_KEY,
    JSON.stringify(stored.filter((aside) => aside.at !== at))
  );
  const dropped = stored.filter((aside) => aside.at === at);
  return () => putBackAside(storage, dropped);
};

/** The plans the student turned down, newest first. */
export const readPlansAside = (storage: LinkStorage): PlanAside[] =>
  readStoredAside(storage).flatMap(({ at, from, text }) => {
    try {
      return [{ at, from, plan: parseSavedPlan(text) }];
    } catch {
      return [];
    }
  });

const isLink = (value: unknown): value is Link => {
  const link = value as Link | null;
  return (
    typeof link?.userId === "string" &&
    typeof link.planId === "string" &&
    typeof link.base === "string" &&
    Array.isArray(link.sent) &&
    (link.row === null || typeof link.row?.id === "string")
  );
};

class UnreadablePlan extends Error {}

const readRow = ({ data, ...row }: AccountRow): AccountPlan => {
  const text = JSON.stringify(data);
  try {
    const plan = parseSavedPlan(text);
    // Throws when the times of a course aren't times
    planKey(plan);
    return { ...row, plan, text };
  } catch {
    throw new UnreadablePlan();
  }
};

/** What to do about the plan here (`mine`, as a key) and the plan in the account. Only "save" writes to the account. */
function decide(
  mine: string,
  link: Link | null,
  theirs: AccountPlan | null
): "ask" | "same" | "save" | "take" {
  const theirKey = theirs ? planKey(theirs.plan) : EMPTY;
  if (mine === theirKey) {
    return "same";
  }
  if (!theirs) {
    // Never saved, not arrived, or the row is gone. Without a link it can be anybody's plan
    return link ? "save" : "ask";
  }
  if (link?.row?.id !== theirs.id) {
    return mine === EMPTY ? "take" : "ask";
  }
  // The account holds what this browser sent, or what both had: the plan here is the newer one
  if (theirKey === link.base || link.sent.includes(theirKey)) {
    return "save";
  }
  return mine === link.base ? "take" : "ask";
}

/**
 * One tab at a time, where the browser can arrange it (every browser since 2022). Without it an update still only hits
 * the version that was read, but two tabs that change the plan at the same moment can lose one of the changes.
 */
const inTurn = async (work: () => Promise<void>): Promise<void> => {
  if (typeof navigator !== "undefined" && navigator.locks) {
    await navigator.locks.request("litheplan-account", work);
  } else {
    await work();
  }
};

export const ACCOUNT_OFF: AccountState = {
  isPublic: false,
  noRoomForCopy: false,
  postponed: false,
  problem: null,
  question: null,
  status: "off",
  unsaved: false,
  user: null,
};

const SAVED = {
  noRoomForCopy: false,
  postponed: false,
  problem: null,
  question: null,
  status: "saved",
  unsaved: false,
} as const;

export function createAccountSync({
  cloud,
  getStorage,
  isSignedIn = () => true,
  store,
}: {
  cloud: AccountCloud;
  getStorage: () => LinkStorage;
  /** Is the browser's session still that person's? Another tab can have signed them out a moment ago. */
  isSignedIn?: (userId: string) => boolean;
  store: PlanStore;
}) {
  let state = ACCOUNT_OFF;
  /** The account's plan as last seen by this tab; undefined until it has been read. */
  let known: AccountPlan | null | undefined;
  /** The link of a plan that the browser refused to store. Null while this tab shows the stored plan. */
  let own: { link: Link | null } | null = null;
  let running: Promise<void> | null = null;
  let isWanted = false;
  let failures = 0;
  let misses = 0;
  let warnedAt = 0;
  /** True while the account's plan is put in the browser: that is no change of the student's. */
  let isTakingOver = false;
  let retry: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();

  const publish = (next: Partial<AccountState>) => {
    state = { ...state, ...next };
    for (const listener of listeners) {
      listener();
    }
  };

  const isCurrent = (user: AccountUser) => state.user?.id === user.id;

  /** Before anything is written down as this person's. */
  const checkSession = (user: AccountUser) => {
    if (!(isCurrent(user) && isSignedIn(user.id))) {
      throw new Error("Nobody, or somebody else, is signed in now");
    }
  };

  const readStoredLink = (): Link | null => {
    try {
      const link: unknown = JSON.parse(
        getStorage().getItem(LINK_KEY) ?? "null"
      );
      return isLink(link) ? link : null;
    } catch {
      return null;
    }
  };

  const readLink = (): Link | null => (own ? own.link : readStoredLink());

  /** What this browser's plan and that account have agreed on, if anything. */
  const linkOf = (user: AccountUser): Link | null => {
    const link = readLink();
    const { plan, unreadable } = store.getSnapshot();
    return link?.userId === user.id && link.planId === plan.id && !unreadable
      ? link
      : null;
  };

  /** Known without asking the account: is there something here that it hasn't confirmed? */
  const isUnsaved = (user: AccountUser): boolean =>
    planKey(store.getSnapshot().plan) !== (linkOf(user)?.base ?? EMPTY);

  const removeStoredLink = () => {
    try {
      getStorage().removeItem(LINK_KEY);
    } catch {
      // Then nothing could be stored either
    }
  };

  const writeLink = (link: Link | null) => {
    own = store.getSnapshot().saved ? null : { link };
    if (link && own) {
      return;
    }
    if (!link) {
      removeStoredLink();
      return;
    }
    try {
      getStorage().setItem(LINK_KEY, JSON.stringify(link));
    } catch {
      // Better none than an old one: without a link the student is asked
      removeStoredLink();
    }
  };

  /** The link goes with its plan: into this tab when the browser refuses the plan, and back when there is room again. */
  const followPlan = () => {
    const { plan, saved } = store.getSnapshot();
    if (!saved) {
      own ??= { link: readStoredLink() };
    } else if (own) {
      const { link } = own;
      own = null;
      if (link?.planId === plan.id && !isTakingOver) {
        writeLink(link);
      }
    }
  };

  /** False when the browser has no room for it. */
  const putAside = (from: PlanAside["from"], text: string): boolean => {
    try {
      const storage = getStorage();
      if (readStoredAside(storage).some((other) => other.text === text)) {
        return true;
      }
      const aside = [
        { at: new Date().toISOString(), from, text },
        ...readStoredAside(storage),
      ];
      storage.setItem(
        PLANS_ASIDE_KEY,
        JSON.stringify(aside.slice(0, MAX_PLANS_ASIDE))
      );
      return true;
    } catch {
      return false;
    }
  };

  /** Whatever can't be read in the account's plan is gone at the next save, so all of it is kept here first. */
  const keepWhole = (row: AccountPlan | null): boolean =>
    !row || readsWhole(row.text) || putAside("account", row.text);

  const agree = (user: AccountUser, row: AccountPlan | null) => {
    writeLink({
      base: row ? planKey(row.plan) : EMPTY,
      planId: store.getSnapshot().plan.id,
      row: row && { id: row.id, updatedAt: row.updatedAt },
      sent: [],
      userId: user.id,
    });
  };

  const takeOver = (plan: StudentProfile) => {
    isTakingOver = true;
    store.replace(plan);
    isTakingOver = false;
  };

  const save = async (
    user: AccountUser,
    link: Link,
    row: AccountPlan | null
  ) => {
    const { plan } = store.getSnapshot();
    const key = planKey(plan);
    publish({ question: null, status: "saving", unsaved: true });
    // Written down before it is sent: if the answer is lost, the account's new plan is known to be this one
    const target = row ??
      link.row ?? { id: crypto.randomUUID(), updatedAt: null };
    writeLink({
      ...link,
      row: { id: target.id, updatedAt: target.updatedAt },
      sent: [...link.sent.filter((other) => other !== key), key],
    });
    known = undefined;
    const updatedAt = row
      ? await cloud.update(row, plan)
      : await cloud.insert({ id: target.id, plan, userId: user.id });
    isWanted = true;
    if (updatedAt === null) {
      // Changed or made elsewhere in the meantime: read it and look again
      misses += 1;
      if (misses > MAX_MISSES) {
        throw new Error("The account's plan can't be written");
      }
      return;
    }
    misses = 0;
    checkSession(user);
    known = {
      id: target.id,
      isPublic: row?.isPublic,
      plan,
      text: JSON.stringify(plan),
      updatedAt,
    };
    writeLink({
      base: key,
      planId: plan.id,
      row: { id: target.id, updatedAt },
      sent: [],
      userId: user.id,
    });
  };

  /** The account's plan, read again unless this tab made the latest change to it. */
  const look = async (user: AccountUser): Promise<void> => {
    if (
      known !== undefined &&
      known?.updatedAt === readLink()?.row?.updatedAt
    ) {
      return;
    }
    if (state.status !== "ask") {
      publish({
        status: state.unsaved && linkOf(user) ? "saving" : "loading",
      });
    }
    const row = await cloud.load(user.id);
    checkSession(user);
    known = row && readRow(row);
    publish({ isPublic: known?.isPublic === true });
  };

  /** Brings browser and account one step closer. */
  const step = async (user: AccountUser) => {
    await look(user);
    checkSession(user);
    // From here to the first write nothing waits, so nobody can change the plan in between
    store.refresh();
    const { plan: mine } = store.getSnapshot();
    const theirs = known ?? null;
    const link = linkOf(user);
    const choice = decide(planKey(mine), link, theirs);
    if (choice !== "ask" && !keepWhole(theirs)) {
      throw new UnreadablePlan();
    }

    switch (choice) {
      case "same":
        // Kept in the storage even when empty, so that the link still fits after a reload
        takeOver(mine);
        agree(user, theirs);
        publish(SAVED);
        break;
      case "take":
        takeOver(theirs?.plan ?? mine);
        agree(user, theirs);
        publish(SAVED);
        break;
      case "save":
        await save(user, link as Link, theirs);
        break;
      default:
        publish({ question: { mine, theirs }, status: "ask", unsaved: true });
    }
  };

  const fail = (user: AccountUser, error: unknown) => {
    isWanted = false;
    known = undefined;
    publish({
      problem: error instanceof UnreadablePlan ? "unreadable" : "unreachable",
      status: "problem",
      unsaved: isUnsaved(user),
    });
    clearTimeout(retry);
    retry = setTimeout(sync, RETRY_MS[Math.min(failures, RETRY_MS.length - 1)]);
    failures += 1;
  };

  const run = async () => {
    while (isWanted && state.user) {
      isWanted = false;
      const { user } = state;
      try {
        await inTurn(() => step(user));
        failures = 0;
      } catch (error) {
        if (isCurrent(user)) {
          fail(user, error);
        }
      }
    }
    running = null;
  };

  function sync(): Promise<void> {
    if (!state.user) {
      return Promise.resolve();
    }
    isWanted = true;
    clearTimeout(retry);
    running ??= run();
    return running;
  }

  // The link is worth nothing when the browser's plan couldn't be read. Said now, before the first change hides it.
  if (store.getSnapshot().unreadable) {
    writeLink(null);
  }
  store.subscribe(() => {
    followPlan();
    if (
      state.user &&
      !isTakingOver &&
      planKey(store.getSnapshot().plan) !== readLink()?.base
    ) {
      publish(
        state.status === "ask" ? {} : { status: "saving", unsaved: true }
      );
      sync();
    }
  });

  return {
    /** The student's answer to `question`. The plan that isn't chosen is put aside in this browser. */
    answer(choice: "mine" | "theirs") {
      const { noRoomForCopy, question, user } = state;
      if (
        !(question && user) ||
        (noRoomForCopy && Date.now() - warnedAt < DOUBLE_PRESS_MS)
      ) {
        return;
      }
      store.refresh();
      const { theirs } = question;
      const mine = store.getSnapshot().plan;
      const isKept =
        choice === "theirs"
          ? putAside("browser", JSON.stringify(mine)) && keepWhole(theirs)
          : !theirs ||
            planKey(theirs.plan) === EMPTY ||
            putAside("account", theirs.text);
      if (!(isKept || noRoomForCopy)) {
        warnedAt = Date.now();
        publish({ noRoomForCopy: true });
        return;
      }
      if (choice === "theirs") {
        takeOver(theirs?.plan ?? createEmptyProfile());
      }
      agree(user, theirs);
      publish({ noRoomForCopy: false, question: null, status: "saving" });
      sync();
    },

    /** Another tab has saved or answered. */
    check: () => sync(),

    getState: () => state,

    /** At sign-out: from now on nothing here belongs to an account. */
    leave() {
      this.setUser(null);
      writeLink(null);
    },

    /**
     * Takes the plan, and every copy of an earlier one, out of this browser. Returns the way back: "aside" when there
     * is another plan here by then, and "no room" when the browser can't hold all of it any more.
     */
    forget(): () => "aside" | "back" | "no room" {
      this.leave();
      store.refresh();
      const { plan } = store.getSnapshot();
      const key = planKey(plan);
      let asides: StoredAside[] = [];
      const copies: [string, string][] = [];
      try {
        const storage = getStorage();
        asides = readStoredAside(storage);
        for (const name of [REPLACED_PLAN_KEY, PLAN_BACKUP_KEY]) {
          const text = storage.getItem(name);
          if (text) {
            copies.push([name, text]);
          }
        }
        storage.removeItem(PLANS_ASIDE_KEY);
        storage.removeItem(REPLACED_PLAN_KEY);
      } catch {
        // Nothing could have been stored either
      }
      const putBackPlan = store.forget();
      const at = new Date().toISOString();
      const old: StoredAside[] =
        key === EMPTY
          ? []
          : [{ at, from: "browser", text: JSON.stringify(plan) }];
      return () => {
        store.refresh();
        const now = planKey(store.getSnapshot().plan);
        const isOther = now !== EMPTY && now !== key;
        let isBack = isOther || putBackPlan();
        try {
          const storage = getStorage();
          const back = isOther ? [...old, ...asides] : asides;
          isBack = putBackAside(storage, back) && isBack;
          for (const [name, text] of copies) {
            storage.setItem(name, text);
          }
        } catch {
          isBack = false;
        }
        if (!isBack) {
          return "no room";
        }
        return isOther ? "aside" : "back";
      };
    },

    /** "Decide later", and the way back to the question. */
    postpone(postponed: boolean) {
      publish({ noRoomForCopy: false, postponed });
    },

    /** Reads the account again: when the tab is looked at, the network is back, or the student presses "Try again". */
    refresh() {
      known = undefined;
      return sync();
    },

    setUser(user: AccountUser | null) {
      if (user?.id === state.user?.id) {
        return;
      }
      clearTimeout(retry);
      known = undefined;
      failures = 0;
      misses = 0;
      state = ACCOUNT_OFF;
      if (user && (readLink()?.userId ?? user.id) !== user.id) {
        // The plan changes under this person now, and the other one may come back to it
        writeLink(null);
      }
      publish(
        user ? { status: "loading", unsaved: isUnsaved(user), user } : {}
      );
      sync();
    },

    /** Resolves when nothing is on its way any more. */
    async settled() {
      while (running) {
        await running;
      }
    },

    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type AccountSync = ReturnType<typeof createAccountSync>;

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Course } from "@/types/course";
import { createEmptyProfile, type StudentProfile } from "@/types/profile";
import {
  type AccountCloud,
  type AccountRow,
  comparePlans,
  createAccountSync,
  dropPlanAside,
  LINK_KEY,
  PLANS_ASIDE_KEY,
  planKey,
  readPlansAside,
} from "./account-sync";
import { REPLACED_PLAN_KEY } from "./plan-backup";
import {
  createPlanStore,
  PLAN_BACKUP_KEY,
  PLAN_STORAGE_KEY,
} from "./plan-store";
import { addCourseToProfile, removeCourseFromProfile } from "./profile-utils";

// The worst this code can do is lose a student's plan. Each test is one way that could happen.

const course = (id: string): Course => ({
  block: ["1"],
  campus: "Linköping",
  credits: 6,
  examination: ["TEN"],
  id,
  level: "avancerad nivå",
  name: id,
  pace: "100%",
  period: ["1"],
  programs: [],
  term: ["7", "8", "9"],
});

const planOf = (...ids: string[]): StudentProfile =>
  ids.reduce(
    (plan, id) => addCourseToProfile(plan, course(id), 7),
    createEmptyProfile()
  );

const idsOf = (plan: StudentProfile | undefined) =>
  plan?.terms[7].map(({ id }) => id);

const ANNA = { email: "anna@example.com", id: "anna" };
const BO = { email: "bo@example.com", id: "bo" };

interface Saved {
  created: number;
  data: string;
  id: string;
  updatedAt: string;
  userId: string;
}

/** The table as it is in the database: whole rows, and an update that only hits the version it was meant for. */
function createServer() {
  const rows: Saved[] = [];
  let clock = 0;
  let writes = 0;
  /** Runs before a request is answered; throw to fail it. */
  const hooks: {
    afterWrite?: () => Promise<void> | void;
    before?: (kind: "insert" | "load" | "update") => Promise<void> | void;
  } = {};
  const tick = () => {
    clock += 1;
    return `t${clock}`;
  };
  const newestOf = (userId: string) =>
    rows
      .filter((row) => row.userId === userId)
      .sort((a, b) => b.created - a.created)[0];

  const cloud: AccountCloud = {
    async insert(row) {
      await hooks.before?.("insert");
      if (rows.some(({ id }) => id === row.id)) {
        return null;
      }
      writes += 1;
      const updatedAt = tick();
      rows.push({
        created: clock,
        data: JSON.stringify(row.plan),
        id: row.id,
        updatedAt,
        userId: row.userId,
      });
      await hooks.afterWrite?.();
      return updatedAt;
    },
    async load(userId) {
      await hooks.before?.("load");
      const row = newestOf(userId);
      return row
        ? { data: JSON.parse(row.data), id: row.id, updatedAt: row.updatedAt }
        : null;
    },
    async update(seen: Pick<AccountRow, "id" | "updatedAt">, plan) {
      await hooks.before?.("update");
      const row = rows.find(
        ({ id, updatedAt }) => id === seen.id && updatedAt === seen.updatedAt
      );
      if (!row) {
        return null;
      }
      writes += 1;
      row.data = JSON.stringify(plan);
      row.updatedAt = tick();
      await hooks.afterWrite?.();
      return row.updatedAt;
    },
  };

  return {
    cloud,
    hooks,
    plansOf: (userId: string) =>
      rows
        .filter((row) => row.userId === userId)
        .map((row) => idsOf(JSON.parse(row.data))),
    put(userId: string, plan: unknown) {
      const updatedAt = tick();
      rows.push({
        created: clock,
        data: JSON.stringify(plan),
        id: `row-${clock}`,
        updatedAt,
        userId,
      });
    },
    /** What the site of today does: replaces the newest row, whatever it holds. */
    overwrite(userId: string, plan: StudentProfile) {
      const row = newestOf(userId);
      if (row) {
        row.data = JSON.stringify(plan);
        row.updatedAt = tick();
      }
    },
    get writes() {
      return writes;
    },
  };
}

type Server = ReturnType<typeof createServer>;

const createStorage = () => {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    items,
    removeItem: (key: string) => {
      items.delete(key);
    },
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
  };
};

/** One open tab. Tabs that share a `storage` are the same browser. */
function openTab(
  server: Server,
  storage = createStorage(),
  isSignedIn?: (userId: string) => boolean
) {
  const store = createPlanStore(() => storage);
  const sync = createAccountSync({
    cloud: server.cloud,
    getStorage: () => storage,
    isSignedIn,
    store,
  });
  return {
    add: (id: string) =>
      store.update((plan) => addCourseToProfile(plan, course(id), 7)),
    aside: () => readPlansAside(storage).map(({ plan }) => idsOf(plan)),
    get ids() {
      return idsOf(store.getSnapshot().plan);
    },
    remove: (id: string) =>
      store.update((plan) => removeCourseFromProfile(plan, id)),
    async signIn(user = ANNA) {
      sync.setUser(user);
      await sync.settled();
    },
    get state() {
      return sync.getState();
    },
    storage,
    store,
    sync,
  };
}

type Tab = ReturnType<typeof openTab>;

const settle = async (...tabs: Tab[]) => {
  for (const tab of tabs) {
    await tab.sync.settled();
  }
};

let server: Server;
beforeEach(() => {
  vi.useFakeTimers();
  server = createServer();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("a normal day", () => {
  it("shows the account's plan in an empty browser and saves changes to the same row", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    await tab.signIn();
    expect(tab.ids).toEqual(["AAAA01"]);

    tab.add("BBBB02");
    tab.add("CCCC03");
    await settle(tab);

    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02", "CCCC03"]]);
    expect(tab.state.status).toBe("saved");
  });

  it("makes one row for a new account, however many changes follow", async () => {
    const tab = openTab(server);
    await tab.signIn();
    expect(server.writes).toBe(0);

    tab.add("AAAA01");
    tab.add("BBBB02");
    await settle(tab);
    tab.add("CCCC03");
    await settle(tab);

    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02", "CCCC03"]]);
  });

  it("saves a cleared plan as cleared", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    await tab.signIn();
    tab.remove("AAAA01");
    await settle(tab);

    expect(server.plansOf(ANNA.id)).toEqual([[]]);
  });

  it("never says that a plan is in the account before it knows", async () => {
    server.hooks.before = (kind) => {
      if (kind !== "load") {
        throw new Error("down");
      }
    };
    const tab = openTab(server);
    await tab.signIn();
    tab.add("AAAA01");
    await settle(tab);

    // The page is loaded again, and the account hasn't answered yet: signing out and clearing would lose the plan
    const reloaded = openTab(server, tab.storage);
    reloaded.sync.setUser(ANNA);
    expect(reloaded.state).toMatchObject({ status: "saving", unsaved: true });

    const guest = openTab(server);
    guest.add("BBBB02");
    guest.sync.setUser(BO);
    expect(guest.state).toMatchObject({ status: "loading", unsaved: true });
  });

  it("doesn't call a plan unsaved that was saved before the reload", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    await tab.signIn();
    const reloaded = openTab(server, tab.storage);
    reloaded.sync.setUser(ANNA);
    expect(reloaded.state).toMatchObject({ status: "loading", unsaved: false });
  });

  it("goes on after a reload without asking anything", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const first = openTab(server);
    await first.signIn();
    first.add("BBBB02");
    await settle(first);

    const reloaded = openTab(server, first.storage);
    reloaded.add("CCCC03");
    await reloaded.signIn();

    expect(reloaded.state.question).toBeNull();
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02", "CCCC03"]]);
  });

  it("does nothing for a guest", async () => {
    const tab = openTab(server);
    tab.add("AAAA01");
    await settle(tab);
    expect(server.writes).toBe(0);
    expect(tab.state.status).toBe("off");
  });
});

describe("an account with several saved rows", () => {
  it("uses the newest one, changes only that, and adds none", async () => {
    server.put(ANNA.id, planOf("OLDD01"));
    server.put(ANNA.id, planOf("NEWW01"));
    const tab = openTab(server);
    await tab.signIn();
    expect(tab.ids).toEqual(["NEWW01"]);

    tab.add("BBBB02");
    await settle(tab);
    expect(server.plansOf(ANNA.id)).toEqual([["OLDD01"], ["NEWW01", "BBBB02"]]);
  });

  it("asks when another row has become the newest", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    await tab.signIn();
    server.put(ANNA.id, planOf("ZZZZ09"));
    await tab.sync.refresh();

    expect(tab.state.status).toBe("ask");
    expect(tab.ids).toEqual(["AAAA01"]);
  });
});

describe("failing", () => {
  it("never writes before a load has succeeded", async () => {
    server.put(ANNA.id, planOf("AAAA01", "BBBB02"));
    server.hooks.before = (kind) => {
      if (kind === "load") {
        throw new Error("no answer");
      }
    };
    const tab = openTab(server);
    await tab.signIn();
    tab.add("CCCC03");
    await settle(tab);

    expect(server.writes).toBe(0);
    expect(tab.state).toMatchObject({ status: "problem", unsaved: true });
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02"]]);

    // The account answers again: two plans, so the student chooses
    server.hooks.before = undefined;
    await tab.sync.refresh();
    expect(tab.state.status).toBe("ask");
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02"]]);
  });

  it("keeps the change in the browser when a save fails, says so, and tries again by itself", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    await tab.signIn();
    server.hooks.before = () => {
      throw new Error("no answer");
    };
    tab.add("BBBB02");
    await settle(tab);
    expect(tab.state).toMatchObject({ status: "problem", unsaved: true });
    expect(tab.ids).toEqual(["AAAA01", "BBBB02"]);

    server.hooks.before = undefined;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(tab.state.status).toBe("saved");
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02"]]);
  });

  it("saves the change after a reload when the tab was closed before it got through", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    await tab.signIn();
    server.hooks.before = () => {
      throw new Error("no answer");
    };
    tab.add("BBBB02");
    await settle(tab);
    server.hooks.before = undefined;

    const reloaded = openTab(server, tab.storage);
    await reloaded.signIn();
    expect(reloaded.ids).toEqual(["AAAA01", "BBBB02"]);
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02"]]);
  });

  it("knows its own save again when only the answer was lost", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    await tab.signIn();
    server.hooks.afterWrite = () => {
      throw new Error("the answer never came");
    };
    tab.add("BBBB02");
    await settle(tab);
    tab.add("CCCC03");
    server.hooks.afterWrite = undefined;
    await tab.sync.refresh();

    expect(tab.state.status).toBe("saved");
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02", "CCCC03"]]);
  });

  it("doesn't bring back a change the student undid while the answer was lost", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    await tab.signIn();
    server.hooks.afterWrite = () => {
      throw new Error("the answer never came");
    };
    tab.add("BBBB02");
    await settle(tab);
    server.hooks.afterWrite = undefined;
    tab.remove("BBBB02");
    await tab.sync.refresh();

    expect(tab.ids).toEqual(["AAAA01"]);
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01"]]);
  });

  it("gives up, and says so, when the account never accepts a write", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    await tab.signIn();
    server.cloud.update = () => Promise.resolve(null);
    tab.add("BBBB02");
    await settle(tab);
    expect(tab.state).toMatchObject({ status: "problem", unsaved: true });
    expect(tab.ids).toEqual(["AAAA01", "BBBB02"]);
  });

  it("makes one row, not two, when the answer to the first save was lost", async () => {
    const tab = openTab(server);
    await tab.signIn();
    server.hooks.afterWrite = () => {
      throw new Error("the answer never came");
    };
    tab.add("AAAA01");
    await settle(tab);
    tab.add("BBBB02");
    server.hooks.afterWrite = undefined;
    await tab.sync.refresh();

    expect(tab.state.status).toBe("saved");
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02"]]);
  });

  it("leaves a saved plan it can't read alone", async () => {
    server.put(ANNA.id, { something: "else" });
    const tab = openTab(server);
    await tab.signIn();
    tab.add("AAAA01");
    await settle(tab);

    expect(server.writes).toBe(0);
    expect(tab.state).toMatchObject({ problem: "unreadable", unsaved: true });
  });

  it("puts the account's whole plan aside when part of it can't be read", async () => {
    const plan = planOf("AAAA01");
    server.put(ANNA.id, {
      ...plan,
      terms: { ...plan.terms, 8: [{ id: "NOCREDIT" }] },
    });
    const tab = openTab(server);
    await tab.signIn();
    expect(tab.ids).toEqual(["AAAA01"]);
    expect(tab.storage.getItem(PLANS_ASIDE_KEY)).toContain("NOCREDIT");
  });
});

describe("slow", () => {
  it("saves one at a time, and the last state wins", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    await tab.signIn();
    let running = 0;
    let most = 0;
    server.hooks.before = async () => {
      running += 1;
      most = Math.max(most, running);
      await new Promise((resolve) => setTimeout(resolve, 1000));
      running -= 1;
    };
    for (const id of ["BBBB02", "CCCC03", "DDDD04"]) {
      tab.add(id);
    }
    tab.remove("BBBB02");
    expect(tab.state.status).toBe("saving");
    await vi.advanceTimersByTimeAsync(10_000);

    expect(most).toBe(1);
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "CCCC03", "DDDD04"]]);
    expect(tab.state.status).toBe("saved");
  });

  it("asks when a course was added before the account's plan arrived in an unknown browser", async () => {
    server.put(ANNA.id, planOf("AAAA01", "BBBB02"));
    server.hooks.before = () =>
      new Promise((resolve) => setTimeout(resolve, 3000));
    const tab = openTab(server);
    tab.sync.setUser(ANNA);
    tab.add("CCCC03");
    await vi.advanceTimersByTimeAsync(10_000);

    expect(tab.state.status).toBe("ask");
    expect(tab.ids).toEqual(["CCCC03"]);
    expect(server.writes).toBe(0);
  });

  it("drops an answer that comes after the student has signed out", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    server.hooks.before = () =>
      new Promise((resolve) => setTimeout(resolve, 3000));
    const tab = openTab(server);
    tab.sync.setUser(ANNA);
    await vi.advanceTimersByTimeAsync(1000);
    tab.sync.setUser(null);
    await vi.advanceTimersByTimeAsync(10_000);

    expect(tab.ids).toEqual([]);
    expect(tab.state.status).toBe("off");
  });
});

describe("two devices", () => {
  let phone: Tab;
  let laptop: Tab;
  beforeEach(async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    phone = openTab(server);
    laptop = openTab(server);
    await phone.signIn();
    await laptop.signIn();
  });

  it("takes over the other device's change when nothing was changed here", async () => {
    phone.add("BBBB02");
    await settle(phone);
    await laptop.sync.refresh();
    expect(laptop.ids).toEqual(["AAAA01", "BBBB02"]);
    expect(laptop.state.question).toBeNull();
  });

  it("asks when both have changed, and writes nothing until the answer", async () => {
    phone.add("BBBB02");
    await settle(phone);
    laptop.add("CCCC03");
    await settle(laptop);

    expect(laptop.state.status).toBe("ask");
    expect(idsOf(laptop.state.question?.theirs?.plan)).toEqual([
      "AAAA01",
      "BBBB02",
    ]);
    laptop.add("DDDD04");
    await settle(laptop);
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02"]]);
  });

  it("keeps this one: saves it and puts the other aside", async () => {
    phone.add("BBBB02");
    await settle(phone);
    laptop.add("CCCC03");
    await settle(laptop);
    laptop.sync.answer("mine");
    await settle(laptop);

    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "CCCC03"]]);
    expect(laptop.aside()).toEqual([["AAAA01", "BBBB02"]]);
    expect(laptop.state.status).toBe("saved");
  });

  it("uses the other one: shows it and puts this one aside", async () => {
    phone.add("BBBB02");
    await settle(phone);
    laptop.add("CCCC03");
    await settle(laptop);
    laptop.sync.answer("theirs");
    await settle(laptop);

    expect(laptop.ids).toEqual(["AAAA01", "BBBB02"]);
    expect(laptop.aside()).toEqual([["AAAA01", "CCCC03"]]);
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02"]]);
  });

  it("asks again when the other device changed once more before the answer", async () => {
    phone.add("BBBB02");
    await settle(phone);
    laptop.add("CCCC03");
    await settle(laptop);
    phone.add("EEEE05");
    await settle(phone);
    laptop.sync.answer("mine");
    await settle(laptop);

    expect(laptop.state.status).toBe("ask");
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02", "EEEE05"]]);
  });

  it("doesn't ask when both made the same change", async () => {
    phone.add("BBBB02");
    laptop.add("BBBB02");
    await settle(phone, laptop);
    expect(laptop.state.status).toBe("saved");
  });

  it("notices what the old site, still open somewhere, has written over", async () => {
    server.overwrite(ANNA.id, planOf("OLDD01"));
    laptop.add("CCCC03");
    await settle(laptop);
    expect(laptop.state.status).toBe("ask");
    expect(laptop.ids).toEqual(["AAAA01", "CCCC03"]);
  });

  it("makes no copy it can't keep: a refused copy stops the answer until it is given again", async () => {
    phone.add("BBBB02");
    await settle(phone);
    laptop.add("CCCC03");
    await settle(laptop);
    const { setItem } = laptop.storage;
    laptop.storage.setItem = (key, value) => {
      if (key === PLANS_ASIDE_KEY) {
        throw new Error("quota");
      }
      setItem(key, value);
    };
    laptop.sync.answer("mine");
    await settle(laptop);
    expect(laptop.state).toMatchObject({ noRoomForCopy: true, status: "ask" });
    // The end of a double press is no second answer
    laptop.sync.answer("mine");
    await settle(laptop);
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02"]]);

    vi.advanceTimersByTime(2000);
    laptop.sync.answer("mine");
    await settle(laptop);
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "CCCC03"]]);
  });
});

describe("two tabs", () => {
  it("never overwrites what the other tab saved", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const first = openTab(server);
    await first.signIn();
    const second = openTab(server, first.storage);
    await second.signIn();

    first.add("BBBB02");
    await settle(first);
    second.add("CCCC03");
    await settle(second);
    await first.sync.refresh();

    const all = ["AAAA01", "BBBB02", "CCCC03"];
    expect(server.plansOf(ANNA.id)).toEqual([all]);
    expect(first.ids).toEqual(all);
    expect(first.state.question ?? second.state.question).toBeNull();
  });

  it("saves changes made in both at the same moment", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const first = openTab(server);
    await first.signIn();
    const second = openTab(server, first.storage);
    await second.signIn();

    first.add("BBBB02");
    second.add("CCCC03");
    await settle(first, second);
    await first.sync.refresh();
    await second.sync.refresh();

    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02", "CCCC03"]]);
    expect(first.state.question ?? second.state.question).toBeNull();
  });

  it("answers for the other tab too", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const first = openTab(server);
    first.add("GUEST1");
    const second = openTab(server, first.storage);
    await first.signIn();
    await second.signIn();
    expect(second.state.status).toBe("ask");

    first.sync.answer("mine");
    await settle(first);
    await second.sync.refresh();
    expect(second.state.status).toBe("saved");
    expect(server.plansOf(ANNA.id)).toEqual([["GUEST1"]]);
  });
});

describe("signing in with a guest plan", () => {
  it("asks when the account has another plan, and touches neither", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    tab.add("GUEST1");
    await tab.signIn();

    expect(tab.state.status).toBe("ask");
    expect(tab.ids).toEqual(["GUEST1"]);
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01"]]);
  });

  it("asks before it puts a guest plan in an empty account", async () => {
    const tab = openTab(server);
    tab.add("GUEST1");
    await tab.signIn();
    expect(tab.state).toMatchObject({
      question: { theirs: null },
      status: "ask",
    });
    expect(server.writes).toBe(0);

    tab.sync.answer("mine");
    await settle(tab);
    expect(server.plansOf(ANNA.id)).toEqual([["GUEST1"]]);
  });

  it("starts empty when that plan was somebody else's, and keeps it aside", async () => {
    const tab = openTab(server);
    tab.add("GUEST1");
    await tab.signIn();
    tab.sync.answer("theirs");
    await settle(tab);

    expect(tab.ids).toEqual([]);
    expect(tab.aside()).toEqual([["GUEST1"]]);
    expect(server.writes).toBe(0);
  });

  it("asks nothing when both are the same", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    tab.add("AAAA01");
    await tab.signIn();
    expect(tab.state.status).toBe("saved");
    expect(server.writes).toBe(0);
  });

  it("shows the account's plan when the browser's own can't be read", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const storage = createStorage();
    storage.setItem(PLAN_STORAGE_KEY, "{broken");
    const tab = openTab(server, storage);
    await tab.signIn();
    expect(tab.ids).toEqual(["AAAA01"]);
    expect(server.writes).toBe(0);
  });
});

describe("a browser that lost its copy", () => {
  it("doesn't take a missing plan for a cleared one", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    await tab.signIn();
    tab.storage.removeItem(PLAN_STORAGE_KEY);

    const reloaded = openTab(server, tab.storage);
    await reloaded.signIn();
    expect(reloaded.ids).toEqual(["AAAA01"]);
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01"]]);
  });

  it("doesn't save a half-read plan over the account's whole one", async () => {
    server.put(ANNA.id, planOf("AAAA01", "BBBB02"));
    const tab = openTab(server);
    await tab.signIn();
    const text = tab.storage.getItem(PLAN_STORAGE_KEY) ?? "";
    const broken = JSON.parse(text);
    broken.terms[7][1].credits = "six";
    tab.storage.setItem(PLAN_STORAGE_KEY, JSON.stringify(broken));

    const reloaded = openTab(server, tab.storage);
    reloaded.add("CCCC03");
    await reloaded.signIn();
    expect(reloaded.state.status).toBe("ask");
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02"]]);
  });

  it("works when the browser refuses to store anything", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const storage = createStorage();
    storage.setItem = () => {
      throw new Error("blocked");
    };
    const tab = openTab(server, storage);
    await tab.signIn();
    tab.add("BBBB02");
    await settle(tab);
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02"]]);
  });
});

/** From now on there is only room for what is there, and for something small like the link. */
const fillUp = (storage: ReturnType<typeof createStorage>) => {
  const { setItem } = storage;
  storage.setItem = (key, value) => {
    if (value.length > (storage.getItem(key)?.length ?? 0) + 80) {
      throw new Error("quota");
    }
    setItem(key, value);
  };
  return () => {
    storage.setItem = setItem;
  };
};

describe("a browser that is full", () => {
  it("never puts its old copy over the course it had no room for", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    await tab.signIn();
    fillUp(tab.storage);
    tab.add("BBBB02");
    await settle(tab);
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02"]]);

    const reloaded = openTab(server, tab.storage);
    await reloaded.signIn();
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02"]]);
    expect(reloaded.ids).toEqual(["AAAA01", "BBBB02"]);
  });

  it("never puts its old copy over what the other device added, however often it is opened", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const phone = openTab(server);
    await phone.signIn();
    fillUp(phone.storage);
    server.overwrite(ANNA.id, planOf("AAAA01", "BBBB02"));

    for (let visit = 0; visit < 3; visit += 1) {
      const opened = openTab(server, phone.storage);
      await opened.signIn();
      expect(opened.ids).toEqual(["AAAA01", "BBBB02"]);
      expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02"]]);
    }
    expect(server.writes).toBe(0);
  });

  it("comes to rest with two tabs, and keeps the courses of both", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const first = openTab(server);
    await first.signIn();
    const second = openTab(server, first.storage);
    await second.signIn();
    fillUp(first.storage);

    first.add("BBBB02");
    await settle(first);
    for (let turn = 0; turn < 5; turn += 1) {
      await second.sync.refresh();
      await first.sync.refresh();
    }
    expect(server.writes).toBe(1);
    second.add("CCCC03");
    await settle(second);
    await first.sync.refresh();
    const all = ["AAAA01", "BBBB02", "CCCC03"];
    expect(server.plansOf(ANNA.id)).toEqual([all]);
    expect([first.ids, second.ids]).toEqual([all, all]);
  });

  it("doesn't empty a new account whose first course had no room", async () => {
    const tab = openTab(server);
    await tab.signIn();
    fillUp(tab.storage);
    tab.add("AAAA01");
    await settle(tab);
    const reloaded = openTab(server, tab.storage);
    await reloaded.signIn();
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01"]]);
    expect(reloaded.ids).toEqual(["AAAA01"]);
  });

  it("stores plan and link again as soon as there is room", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    await tab.signIn();
    const makeRoom = fillUp(tab.storage);
    tab.add("BBBB02");
    await settle(tab);
    makeRoom();
    tab.add("CCCC03");
    // Closed before the answer came: what is stored has to be enough to go on by itself
    const reloaded = openTab(server, tab.storage);
    await reloaded.signIn();
    expect(reloaded.state.status).toBe("saved");
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02", "CCCC03"]]);
  });

  it("leaves an account's plan alone when the part it can't read has no room", async () => {
    const plan = planOf("AAAA01", "BBBB02");
    Object.assign(plan.terms[7][1] ?? {}, { credits: "six" });
    server.put(ANNA.id, plan);
    const tab = openTab(server);
    fillUp(tab.storage);
    await tab.signIn();
    expect(tab.state).toMatchObject({
      problem: "unreadable",
      status: "problem",
    });
    tab.add("CCCC03");
    await settle(tab);
    expect(server.writes).toBe(0);
  });
});

describe("signing out and switching account", () => {
  it("writes nothing down for somebody whom another tab has signed out", async () => {
    let session: string | null = ANNA.id;
    const isSignedIn = (id: string) => session === id;
    const first = openTab(server, undefined, isSignedIn);
    await first.signIn();
    const second = openTab(server, first.storage, isSignedIn);
    await second.signIn();

    session = null;
    first.sync.leave();
    await second.sync.check();
    first.add("FRIEND");
    session = ANNA.id;
    await first.signIn();

    expect(first.state.status).toBe("ask");
    expect(server.plansOf(ANNA.id)).toEqual([]);
  });

  it("asks when somebody else was signed in between", async () => {
    const tab = openTab(server);
    await tab.signIn();
    tab.sync.setUser(BO);
    tab.add("BOBO01");
    await tab.signIn(ANNA);
    expect(tab.state.status).toBe("ask");
    expect(server.plansOf(ANNA.id)).toEqual([]);
  });

  it("never puts one person's plan in another's account", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    server.put(BO.id, planOf("BOBO01"));
    const tab = openTab(server);
    await tab.signIn(ANNA);
    tab.sync.leave();
    await tab.signIn(BO);

    expect(tab.state.status).toBe("ask");
    expect(server.plansOf(BO.id)).toEqual([["BOBO01"]]);
    tab.sync.answer("theirs");
    await settle(tab);
    expect(tab.ids).toEqual(["BOBO01"]);
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01"]]);
  });

  it("asks even when the account changes without a sign-out", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    await tab.signIn(ANNA);
    tab.add("BBBB02");
    await tab.signIn(BO);
    expect(tab.state.status).toBe("ask");
    expect(server.plansOf(BO.id)).toEqual([]);
  });

  it("asks when somebody changed the plan while signed out", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    await tab.signIn();
    tab.sync.leave();
    tab.add("FRIEND");
    await tab.signIn();
    expect(tab.state.status).toBe("ask");
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01"]]);
  });

  it("goes on by itself when the session only ran out", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    await tab.signIn();
    tab.sync.setUser(null);
    tab.add("BBBB02");
    await tab.signIn();
    expect(tab.state.status).toBe("saved");
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01", "BBBB02"]]);
  });

  it("clears the browser when asked, and only the browser", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const tab = openTab(server);
    await tab.signIn();
    tab.storage.setItem(REPLACED_PLAN_KEY, "{}");
    tab.sync.forget();

    expect(tab.ids).toEqual([]);
    expect(tab.storage.items.size).toBe(0);
    expect(server.plansOf(ANNA.id)).toEqual([["AAAA01"]]);
    await tab.signIn();
    expect(tab.ids).toEqual(["AAAA01"]);
  });
});

describe("a removal the student takes back", () => {
  /** A browser with room for so many signs, as a full one has. */
  const limit = (storage: Tab["storage"], room: () => number) => {
    const { setItem } = storage;
    storage.setItem = (key, value) => {
      const others = [...storage.items].filter(([name]) => name !== key);
      const used = others.reduce((sum, [, text]) => sum + text.length, 0);
      if (used + value.length > room()) {
        throw new Error("quota");
      }
      setItem(key, value);
    };
    return () =>
      [...storage.items.values()].reduce((sum, text) => sum + text.length, 0);
  };
  const asides = (...ids: string[]) =>
    JSON.stringify(
      ids.map((id, index) => ({
        at: `2026-12-0${9 - index}T10:00:00.000Z`,
        from: "account",
        text: JSON.stringify(planOf(id)),
      }))
    );

  it("puts a removed plan back in its place, also beside one that another tab has put aside since", () => {
    const { storage } = openTab(server);
    storage.setItem(PLANS_ASIDE_KEY, asides("A1", "B2", "C3", "D4", "E5"));
    const all = () =>
      readPlansAside(storage).map(({ plan }) => idsOf(plan)?.[0]);
    const putBack = dropPlanAside(storage, "2026-12-08T10:00:00.000Z");
    expect(all()).toEqual(["A1", "C3", "D4", "E5"]);

    const others = JSON.parse(storage.getItem(PLANS_ASIDE_KEY) ?? "");
    const newer = { ...others[0], at: "2026-12-10T10:00:00.000Z" };
    storage.setItem(PLANS_ASIDE_KEY, JSON.stringify([newer, ...others]));
    expect(putBack()).toBe(true);
    expect(all()).toEqual(["A1", "A1", "B2", "C3", "D4", "E5"]);
    // A second press changes nothing
    expect(putBack()).toBe(true);
    expect(all()).toHaveLength(6);
  });

  it("puts a removed plan back in a full browser, and says so when something else has taken the room", () => {
    const { storage } = openTab(server);
    storage.setItem(PLANS_ASIDE_KEY, asides("A1", "B2"));
    let room = Number.POSITIVE_INFINITY;
    const used = limit(storage, () => room);
    room = used();
    const at = "2026-12-08T10:00:00.000Z";
    expect(dropPlanAside(storage, at)()).toBe(true);
    expect(readPlansAside(storage)).toHaveLength(2);

    const putBack = dropPlanAside(storage, at);
    storage.setItem("other", "x".repeat(room - used()));
    expect(putBack()).toBe(false);
    expect(readPlansAside(storage)).toHaveLength(1);
    storage.removeItem("other");
    expect(putBack()).toBe(true);
    expect(readPlansAside(storage)).toHaveLength(2);
  });

  it("puts everything back that was cleared, in the other tab too", () => {
    const tab = openTab(server);
    const other = openTab(server, tab.storage);
    tab.add("AAAA01");
    tab.storage.setItem(PLANS_ASIDE_KEY, asides("BBBB02"));
    tab.storage.setItem(REPLACED_PLAN_KEY, "{}");
    tab.storage.setItem(PLAN_BACKUP_KEY, "{broken");
    const before = new Map(tab.storage.items);

    const putBack = tab.sync.forget();
    other.store.reload();
    expect(tab.storage.items.size).toBe(0);
    expect(other.ids).toEqual([]);

    expect(putBack()).toBe("back");
    other.store.reload();
    expect(tab.storage.items).toEqual(before);
    expect(tab.ids).toEqual(["AAAA01"]);
    expect(other.ids).toEqual(["AAAA01"]);
    tab.add("CCCC03");
    expect(
      idsOf(createPlanStore(() => tab.storage).getSnapshot().plan)
    ).toEqual(["AAAA01", "CCCC03"]);
  });

  it("never puts a cleared plan over a newer one from another tab", () => {
    const tab = openTab(server);
    const other = openTab(server, tab.storage);
    tab.add("AAAA01");
    const putBack = tab.sync.forget();
    other.store.reload();
    other.add("NEWW01");

    expect(putBack()).toBe("aside");
    expect(tab.ids).toEqual(["NEWW01"]);
    expect(tab.aside()).toEqual([["AAAA01"]]);
  });

  it("puts back a plan the full browser had refused, beside the older one that is stored", () => {
    const tab = openTab(server);
    tab.add("AAAA01");
    let room = Number.POSITIVE_INFINITY;
    const used = limit(tab.storage, () => room);
    room = used();
    tab.add("BBBB02");
    expect(tab.store.getSnapshot().saved).toBe(false);
    const stored = tab.storage.getItem(PLAN_STORAGE_KEY);

    expect(tab.sync.forget()()).toBe("back");
    expect(tab.ids).toEqual(["AAAA01", "BBBB02"]);
    expect(tab.store.getSnapshot().saved).toBe(false);
    expect(tab.storage.getItem(PLAN_STORAGE_KEY)).toBe(stored);
    // With room again the next change is saved
    room = Number.POSITIVE_INFINITY;
    tab.add("CCCC03");
    expect(tab.store.getSnapshot().saved).toBe(true);
  });

  it("keeps a cleared plan on the page when there is no room for it any more, and stores it at the next try", () => {
    const tab = openTab(server);
    tab.add("AAAA01");
    let room = Number.POSITIVE_INFINITY;
    limit(tab.storage, () => room);
    const putBack = tab.sync.forget();
    room = 10;
    expect(putBack()).toBe("no room");
    expect(tab.ids).toEqual(["AAAA01"]);
    expect(tab.store.getSnapshot().saved).toBe(false);
    room = Number.POSITIVE_INFINITY;
    expect(putBack()).toBe("back");
    expect(tab.store.getSnapshot().saved).toBe(true);
    expect(
      idsOf(createPlanStore(() => tab.storage).getSnapshot().plan)
    ).toEqual(["AAAA01"]);
  });
});

describe("the link between browser and account", () => {
  it("ignores a link it can't read", async () => {
    server.put(ANNA.id, planOf("AAAA01"));
    const storage = createStorage();
    storage.setItem(LINK_KEY, "{broken");
    const tab = openTab(server, storage);
    await tab.signIn();
    expect(tab.ids).toEqual(["AAAA01"]);
  });

  it("compares plans by courses and terms, not by order or old course facts", () => {
    const old = planOf("AAAA01", "BBBB02");
    const now = planOf("BBBB02", "AAAA01");
    now.terms[7][0] = { ...now.terms[7][0], credits: 8 } as Course;
    expect(planKey(old)).toBe(planKey(now));
    expect(planKey(old)).not.toBe(planKey(planOf("AAAA01")));
  });

  it("says what two plans share once, and a course in another term twice", () => {
    const mine = planOf("AAAA01", "BBBB02", "CCCC03");
    const theirs = addCourseToProfile(planOf("AAAA01"), course("BBBB02"), 8);
    const { both, ...only } = comparePlans(mine, theirs);
    const ids = (list: typeof both) =>
      list.map((one) => `${one.term} ${one.course.id}`);

    expect(ids(both)).toEqual(["7 AAAA01"]);
    expect(ids(only.mine)).toEqual(["7 BBBB02", "7 CCCC03"]);
    expect(ids(only.theirs)).toEqual(["8 BBBB02"]);
  });
});

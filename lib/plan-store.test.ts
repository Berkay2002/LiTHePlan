import { describe, expect, it } from "vitest";
import type { Course } from "@/types/course";
import {
  createPlanStore,
  PLAN_BACKUP_KEY,
  PLAN_STORAGE_KEY,
  refreshPlan,
} from "./plan-store";
import { addCourseToProfile } from "./profile-utils";

const course: Course = {
  block: ["2"],
  campus: "Linköping",
  credits: 6,
  examination: ["TEN"],
  id: "TSBK07",
  level: "avancerad nivå",
  name: "Computer Graphics",
  pace: "100%",
  period: ["1"],
  programs: [],
  term: ["8"],
};

const createStorage = (initial: Record<string, string> = {}) => {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    removeItem: (key: string) => items.delete(key),
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
  };
};

// Exactly what the first version wrote: whole courses, `term` overwritten with a number.
const planFromFirstVersion = JSON.stringify({
  created_at: "2025-08-01T10:00:00.000Z",
  id: "old",
  metadata: { advanced_credits: 6, is_valid: true, total_credits: 6 },
  name: "My Master's Plan",
  terms: { 7: [], 8: [{ ...course, term: 8 }], 9: [] },
  updated_at: "2025-08-02T10:00:00.000Z",
});

describe("plan store", () => {
  it("opens a plan saved by the first version", () => {
    const store = createPlanStore(() =>
      createStorage({ [PLAN_STORAGE_KEY]: planFromFirstVersion })
    );
    const { plan } = store.getSnapshot();

    expect(plan.terms[8].map((item) => item.id)).toEqual(["TSBK07"]);
    expect(plan.metadata.total_credits).toBe(6);
  });

  it("saves changes and tells its listeners", () => {
    const storage = createStorage();
    const store = createPlanStore(() => storage);
    let calls = 0;
    store.subscribe(() => {
      calls += 1;
    });

    store.update((plan) => addCourseToProfile(plan, course, 8));

    expect(calls).toBe(1);
    expect(
      createPlanStore(() => storage).getSnapshot().plan.terms[8]
    ).toHaveLength(1);
  });

  it("keeps an unreadable plan aside instead of overwriting it", () => {
    const storage = createStorage({ [PLAN_STORAGE_KEY]: "{broken" });
    const store = createPlanStore(() => storage);

    expect(store.getSnapshot().plan.terms[7]).toEqual([]);
    expect(storage.getItem(PLAN_BACKUP_KEY)).toBe("{broken");
  });

  it("says when the browser refuses to save, and keeps the change on the page", () => {
    const store = createPlanStore(() => ({
      ...createStorage(),
      setItem: () => {
        throw new Error("quota");
      },
    }));

    store.update((plan) => addCourseToProfile(plan, course, 8));

    expect(store.getSnapshot().saved).toBe(false);
    expect(store.getSnapshot().plan.terms[8]).toHaveLength(1);
  });
});

describe("refreshPlan", () => {
  it("takes today's facts and keeps courses the catalogue no longer has", () => {
    const store = createPlanStore(() =>
      createStorage({ [PLAN_STORAGE_KEY]: planFromFirstVersion })
    );
    const { plan } = store.getSnapshot();
    const fresh = { ...course, credits: 12 };

    expect(
      refreshPlan(plan, new Map([["TSBK07", fresh]])).metadata.total_credits
    ).toBe(12);
    expect(refreshPlan(plan, new Map()).terms[8][0]?.id).toBe("TSBK07");
  });
});

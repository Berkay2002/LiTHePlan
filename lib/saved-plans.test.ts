import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Course } from "@/types/course";
import { findPlanIssues } from "./plan-checks";
import {
  createPlanStore,
  PLAN_BACKUP_KEY,
  PLAN_STORAGE_KEY,
  refreshPlan,
} from "./plan-store";
import { MASTER_PROGRAM_TERMS } from "./profile-constants";
import { getCourseBlocksForPeriod } from "./term-plan-schedule";

// Each file is what one earlier version of the site put in localStorage, written by that version's own saving code.
const folder = path.join(import.meta.dirname, "../tests/fixtures/saved-plans");
const files = readdirSync(folder).sort();
const read = (file: string) => readFileSync(path.join(folder, file), "utf8");
const catalogue = new Map<string, Course>(
  JSON.parse(
    readFileSync(path.join(import.meta.dirname, "../data/courses.json"), "utf8")
  ).courses.map((course: Course) => [course.id, course])
);

const open = (text: string) => {
  const items = new Map([[PLAN_STORAGE_KEY, text]]);
  const store = createPlanStore(() => ({
    getItem: (key) => items.get(key) ?? null,
    removeItem: (key) => items.delete(key),
    setItem: (key, value) => items.set(key, value),
  }));
  return { items, store };
};

const blocksOf = (file: string, term: 7 | 8 | 9, id: string) => {
  const { plan } = open(read(file)).store.getSnapshot();
  const course = plan.terms[term].find((one) => one.id === id);
  return ([1, 2] as const).map((period) =>
    course ? getCourseBlocksForPeriod(course, period, term) : null
  );
};

describe.each(files)("plan saved as %s", (file) => {
  const saved = JSON.parse(read(file));

  it("opens with every course in its term, and the credits that count", () => {
    const { items, store } = open(read(file));
    const { plan, saved: isSaved } = store.getSnapshot();

    for (const term of MASTER_PROGRAM_TERMS) {
      expect(plan.terms[term].map(({ id }) => id)).toEqual(
        saved.terms[term].map(({ id }: Course) => id)
      );
    }
    // Before December 2026 both of two courses that can't count together were in the sum
    const bothCounted = file.startsWith("2-") ? 6 : 0;
    expect(plan.metadata.total_credits).toBe(
      saved.metadata.total_credits - bothCounted
    );
    expect(isSaved).toBe(true);
    expect(items.has(PLAN_BACKUP_KEY)).toBe(false);
  });

  it("keeps courses the catalogue no longer has, and points them out", () => {
    const plan = refreshPlan(
      open(read(file)).store.getSnapshot().plan,
      catalogue
    );
    const all = MASTER_PROGRAM_TERMS.flatMap((term) => plan.terms[term]);
    const gone = all.filter(({ id }) => !catalogue.has(id)).map(({ id }) => id);

    expect(all).toHaveLength(Object.values(saved.terms).flat().length);
    expect(
      findPlanIssues(plan, catalogue).flatMap((issue) =>
        issue.type === "not-in-catalogue" ? [issue.courseId] : []
      )
    ).toEqual(gone);
  });

  it("survives a change and a reload", () => {
    const { items, store } = open(read(file));
    store.update((plan) => ({ ...plan, name: "Changed" }));
    const again = open(items.get(PLAN_STORAGE_KEY) ?? "").store.getSnapshot();

    expect(again.plan.name).toBe("Changed");
    expect(again.plan.terms).toEqual(store.getSnapshot().plan.terms);
  });
});

describe("times in old plans", () => {
  // Saved 28 September to 1 November 2025, when the course list sent 0.5 instead of "50%".
  it("reads a pace saved as a number: one block per period", () => {
    const file = "3-2025-09-28-pace-as-number.json";
    expect(blocksOf(file, 8, "TATA54")).toEqual([[3], [1]]);
    expect(blocksOf(file, 7, "TAMS43")).toEqual([[4], [4]]);
  });

  it("reads '2+4' as both blocks", () => {
    const file = "4-2025-11-01-pace-as-text.json";
    expect(blocksOf(file, 9, "TBMI04")).toEqual([[], [2, 4]]);
  });

  it("reads periods and blocks saved as plain numbers", () => {
    const file = "1-2025-07-31-practice-courses.json";
    expect(blocksOf(file, 7, "TQXX33")).toEqual([[1], []]);
    expect(blocksOf(file, 8, "TQXX41")).toEqual([[1], [4]]);
  });
});

import { describe, expect, it, vi } from "vitest";
import { listedById } from "@/lib/catalogue";
import {
  keepReplacedPlan,
  planKey,
  REPLACED_PLAN_KEY,
  readReplacedPlan,
} from "@/lib/plan-backup";
import { createEmptyTerms, type StudentProfile } from "@/types/profile";

vi.mock("server-only", () => ({}));

const storage = () => {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
  };
};

const planOf = (...ids: string[]): StudentProfile => ({
  created_at: new Date(0),
  id: "p",
  metadata: { advanced_credits: 0, is_valid: true, total_credits: 0 },
  name: "",
  terms: {
    ...createEmptyTerms(),
    7: ids.map((id) => {
      const course = listedById.get(id);
      if (!course) {
        throw new Error(`${id} isn't in the catalogue`);
      }
      return course;
    }),
  },
  updated_at: new Date(0),
});

const mine = planOf("TDDE01", "TDDD04");
const friends = planOf("TDDE45");
const anothers = planOf("TDTS08");

describe("the plan from before a copy", () => {
  it("is the same plan whatever order the courses were added in", () => {
    expect(planKey(planOf("TDDD04", "TDDE01"))).toBe(planKey(mine));
    expect(planKey(friends)).not.toBe(planKey(mine));
  });

  it("is kept with what took its place", () => {
    const box = storage();
    expect(keepReplacedPlan(box, mine, friends)).toBe(true);
    const kept = readReplacedPlan(box);
    expect(kept && planKey(kept.plan)).toBe(planKey(mine));
    expect(kept?.replacedBy).toBe(planKey(friends));
  });

  it("survives copying a second plan over an untouched copy", () => {
    const box = storage();
    keepReplacedPlan(box, mine, friends);
    keepReplacedPlan(box, friends, anothers);
    const kept = readReplacedPlan(box);
    expect(kept && planKey(kept.plan)).toBe(planKey(mine));
  });

  it("is the changed copy once the student has worked on it", () => {
    const box = storage();
    keepReplacedPlan(box, mine, friends);
    const worked = planOf("TDDE45", "TDDE01");
    keepReplacedPlan(box, worked, anothers);
    const kept = readReplacedPlan(box);
    expect(kept && planKey(kept.plan)).toBe(planKey(worked));
  });

  it("keeps nothing for an empty plan", () => {
    const box = storage();
    expect(keepReplacedPlan(box, planOf(), friends)).toBe(true);
    expect(box.getItem(REPLACED_PLAN_KEY)).toBeNull();
  });

  it("says no when the browser refuses", () => {
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(keepReplacedPlan(full, mine, friends)).toBe(false);
  });

  it("reads damaged text as no backup", () => {
    const box = storage();
    box.setItem(REPLACED_PLAN_KEY, "{oops");
    expect(readReplacedPlan(box)).toBeNull();
  });
});

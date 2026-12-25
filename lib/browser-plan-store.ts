import { DEMO_PLANS } from "@/lib/demo-plans";
import type { PlanCodes } from "@/lib/plan-link";
import { createPlanStore, type PlanStore } from "@/lib/plan-store";

let store: PlanStore | undefined;
let demo: PlanCodes | undefined;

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

/** The one plan of this tab. With `?demo=` in the address it lives in memory and touches nothing that is saved. */
export const getBrowserStore = (): PlanStore => {
  if (!store) {
    demo =
      DEMO_PLANS[new URLSearchParams(window.location.search).get("demo") ?? ""];
    const memory = demo ? createMemoryStorage() : null;
    store = createPlanStore(() => memory ?? window.localStorage);
  }
  return store;
};

/** The sample plan this tab was opened with. Such a tab has nothing to do with an account. */
export const getDemoPlan = (): PlanCodes | undefined => {
  getBrowserStore();
  return demo;
};

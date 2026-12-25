import type { PlanCodes } from "@/lib/plan-link";

/** Sample plans for looking at the design: `?demo=half`. They never touch what the visitor has saved. */
export const DEMO_PLANS: Record<string, PlanCodes> = {
  empty: { 7: [], 8: [], 9: [] },
  full: {
    7: ["TDDE45", "TDDD04", "TDDE01", "TDDD56", "TDDD07"],
    8: ["TSBK07", "TDDD20", "TAOP88", "TDDE31", "TDDE07"],
    9: ["TDDE15", "TSBB22", "TNM067", "TDDC90"],
  },
  // 48 hp, of which 42 avancerad nivå; TDDD04 and TDTS08 clash in term 7, period 1, block 2.
  half: {
    7: ["TDDE45", "TDDD04", "TDTS08", "TDDE01"],
    8: ["TSBK07", "TDDD20", "TAOP88"],
    9: ["TDDE15"],
  },
};

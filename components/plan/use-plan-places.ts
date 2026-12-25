import { useMemo } from "react";
import { usePlan } from "@/components/plan/plan-provider";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import { countPerPlace, findFreeTerms } from "./places";

/** How many courses of the student's programme fit in each open place, or null until the list is here. */
export function usePlaceCounts() {
  const { courses, plan, programme } = usePlan();
  return useMemo(() => {
    if (!(courses && plan)) {
      return null;
    }
    const all = [...courses.values()];
    const planned = new Set(
      MASTER_PROGRAM_TERMS.flatMap((term) =>
        plan.terms[term].map(({ id }) => id)
      )
    );
    return countPerPlace(all, programme, findFreeTerms(plan, all), planned);
  }, [courses, plan, programme]);
}

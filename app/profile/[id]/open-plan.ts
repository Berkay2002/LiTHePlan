import "server-only";

import { isSavedPlanId, loadSavedPlan } from "@/lib/saved-plan";
import { planFromLink, planFromRow, type SharedPlan } from "@/lib/shared-plan";

export const readAddress = (segment: string): string => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

/** Either kind of link. Null for an address that holds no plan at all. */
export async function openPlan(
  id: string
): Promise<SharedPlan | "missing" | "unavailable" | null> {
  if (!isSavedPlanId(id)) {
    return planFromLink(id);
  }
  const answer = await loadSavedPlan(id);
  return answer.status === "found"
    ? (planFromRow(answer.row) ?? "missing")
    : answer.status;
}

import { codesOf, encodePlan } from "@/lib/plan-link";
import { parseSavedPlan } from "@/lib/plan-store";
import type { StudentProfile } from "@/types/profile";

/** The student's own plan from before they copied somebody else's over it. */
export const REPLACED_PLAN_KEY = "student_profile_before_copy";

export interface ReplacedPlan {
  plan: StudentProfile;
  /** The plan that took its place, as its link. */
  replacedBy: string;
}

type BackupStorage = Pick<Storage, "getItem" | "setItem">;

/** The same for two plans with the same courses at the same times, in whatever order they were added. */
export const planKey = ({ terms }: Pick<StudentProfile, "terms">): string => {
  const codes = codesOf(terms);
  return encodePlan({
    7: codes[7].toSorted(),
    8: codes[8].toSorted(),
    9: codes[9].toSorted(),
  });
};

export function readReplacedPlan(storage: BackupStorage): ReplacedPlan | null {
  try {
    const saved = JSON.parse(storage.getItem(REPLACED_PLAN_KEY) ?? "null");
    return saved
      ? {
          plan: parseSavedPlan(JSON.stringify(saved.plan)),
          replacedBy: String(saved.replacedBy),
        }
      : null;
  } catch {
    return null;
  }
}

/**
 * Puts the plan aside before a copy takes its place. False when the browser refuses, and then nothing may be replaced.
 * A copy that hasn't been touched isn't the student's own work, so copying a second plan keeps the first backup.
 */
export function keepReplacedPlan(
  storage: BackupStorage,
  current: StudentProfile,
  incoming: Pick<StudentProfile, "terms">
): boolean {
  const key = planKey(current);
  if (key === "") {
    return true;
  }
  const earlier = readReplacedPlan(storage);
  const plan = earlier?.replacedBy === key ? earlier.plan : current;
  try {
    storage.setItem(
      REPLACED_PLAN_KEY,
      JSON.stringify({ plan, replacedBy: planKey(incoming) })
    );
    return true;
  } catch {
    return false;
  }
}

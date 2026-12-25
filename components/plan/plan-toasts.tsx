"use client";

import { useEffect, useRef } from "react";
import { usePlan } from "@/components/plan/plan-provider";
import { showToast } from "@/components/ui/toast";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import type { StudentProfile } from "@/types/profile";

const termsById = (plan: StudentProfile) =>
  new Map(
    MASTER_PROGRAM_TERMS.flatMap((term) =>
      plan.terms[term].map(({ id }) => [id, term] as const)
    )
  );

/** Says what changed, whichever button did it, and offers to take it back. */
export function PlanToasts() {
  const { plan, termNumber, undo } = usePlan();
  const before = useRef<ReturnType<typeof termsById> | null>(null);

  useEffect(() => {
    if (!plan) {
      return;
    }
    const now = termsById(plan);
    const old = before.current;
    before.current = now;
    if (!(old && undo)) {
      return;
    }
    const removed = [...old.keys()].filter((id) => !now.has(id));
    const placed = [...now].filter(([id, term]) => old.get(id) !== term);
    // More than one placed at once is a whole plan copied: the page that does it says so itself.
    if (removed.length + placed.length === 0 || placed.length > 1) {
      return;
    }
    const [id, inTerm] = placed[0] ?? [];
    const isSwap = removed.length > 0 && placed.length > 0;
    const term = inTerm && termNumber(inTerm);
    let message = `${removed.length} courses removed`;
    if (isSwap) {
      message = `${id} added to term ${term}, ${removed.join(" and ")} removed`;
    } else if (id) {
      message = `${id} ${old.has(id) ? "moved to" : "added to"} term ${term}`;
    } else if (removed.length === 1) {
      message = `${removed[0]} removed`;
    }
    showToast(message, {
      action: { label: "Undo", onClick: undo },
      // One course took another's place: what went out is never silent.
      isAlwaysSeen: isSwap,
    });
  }, [plan, termNumber, undo]);

  return null;
}

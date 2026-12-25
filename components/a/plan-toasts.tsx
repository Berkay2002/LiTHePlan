"use client";

import { useEffect, useRef } from "react";
import { Toaster, toast } from "sonner";
import { usePlan } from "@/components/plan/plan-provider";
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
  const { plan, undo } = usePlan();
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
    if (removed.length + placed.length === 0) {
      return;
    }
    const [id, term] = placed[0] ?? [];
    let message = `${removed.length} courses removed`;
    if (id && removed.length > 0) {
      message = `${id} is in term ${term}, ${removed.join(" and ")} is out`;
    } else if (id) {
      message = `${id} ${old.has(id) ? "moved to" : "added to"} term ${term}`;
    } else if (removed.length === 1) {
      message = `${removed[0]} removed`;
    }
    toast(message, {
      action: { label: "Undo", onClick: undo },
      id: "plan",
    });
  }, [plan, undo]);

  return (
    <Toaster
      position="bottom-center"
      toastOptions={{
        classNames: {
          actionButton: "toast-action",
          content: "toast-content",
          toast: "toast",
        },
        unstyled: true,
      }}
    />
  );
}

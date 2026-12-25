"use client";

import { BookmarkSimpleIcon } from "@phosphor-icons/react";
import { usePlan } from "@/components/plan/plan-provider";
import { useMaybe } from "@/lib/maybe-list";
import "./maybe-button.css";

/** For a course the student hasn't decided on. It never counts in the plan. */
export function MaybeButton({ id }: { id: string }) {
  const { has, toggle } = useMaybe();
  const { termOf } = usePlan();
  const isMaybe = has(id);
  return (
    <button
      aria-pressed={isMaybe}
      className="maybe"
      // Decided. It keeps its room, so that the button under it stays where it was pressed
      data-decided={termOf(id) ? "" : undefined}
      onClick={() => toggle(id)}
      type="button"
    >
      {/* The same bookmark as in the list. The word stays, so that nothing around the button moves */}
      <BookmarkSimpleIcon
        aria-hidden="true"
        size={20}
        weight={isMaybe ? "fill" : "regular"}
      />
      Maybe
    </button>
  );
}

"use client";

import { useMaybe } from "@/lib/maybe-list";

/** For a course the student hasn't decided on. It never counts in the plan. */
export function MaybeButton({ id }: { id: string }) {
  const { has, toggle } = useMaybe();
  const isMaybe = has(id);
  return (
    <button
      aria-pressed={isMaybe}
      className="maybe"
      onClick={() => toggle(id)}
      type="button"
    >
      {isMaybe ? "On your maybe list" : "Maybe"}
    </button>
  );
}

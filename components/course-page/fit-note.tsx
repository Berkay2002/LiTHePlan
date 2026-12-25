"use client";

import { joinWords } from "@/components/plan/places";
import { usePlan } from "@/components/plan/plan-provider";
import { findFits, fitsPlan } from "@/lib/plan-checks";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";

/** Whether another course has a free place in the visitor's plan. Nothing without a plan. */
export function FitNote({ id }: { id: string }) {
  const { courses, plan, termNumber, termOf } = usePlan();
  const course = courses?.get(id);
  if (
    !(plan && course) ||
    MASTER_PROGRAM_TERMS.every((term) => plan.terms[term].length === 0)
  ) {
    return null;
  }
  const inTerm = termOf(id);
  if (inTerm) {
    return <strong>In your plan, term {termNumber(inTerm)}</strong>;
  }
  const free = findFits(plan, course)
    .filter(({ clashesWith }) => clashesWith.length === 0)
    .map(({ term }) => `${termNumber(term)}`);
  return (
    <strong>
      {fitsPlan(plan, course)
        ? `Fits your plan in term ${joinWords(free)}`
        : "Doesn’t fit your plan"}
    </strong>
  );
}

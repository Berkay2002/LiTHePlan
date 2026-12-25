"use client";

import { joinWords } from "@/components/plan/places";
import { usePlan } from "@/components/plan/plan-provider";

/** Where the courses to know before stand in the plan, and which of them don't come before this one there. */
export function OrderNote({ id, named }: { id: string; named: string[] }) {
  const { termNumber, termOf } = usePlan();
  const own = termOf(id);
  const planned = named.flatMap((code) => {
    const term = termOf(code);
    return term ? [{ code, isLate: own !== null && term > own, term }] : [];
  });
  if (planned.length === 0) {
    return null;
  }
  const say = (ones: typeof planned) =>
    joinWords(
      ones.map(({ code, term }) => `${code} in term ${termNumber(term)}`)
    );
  const late = planned.filter(({ isLate }) => isLate);
  const early = planned.filter(({ isLate }) => !isLate);
  return (
    <p className="order-note">
      {early.length > 0 ? `You have ${say(early)}. ` : null}
      {late.length > 0
        ? `You have ${say(late)}, after ${id} in term ${termNumber(own ?? late[0].term)}.`
        : null}
    </p>
  );
}

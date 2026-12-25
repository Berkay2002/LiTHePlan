"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { usePlan } from "@/components/plan/plan-provider";
import { showToast } from "@/components/ui/toast";
import type { MasterProgramTerm } from "@/lib/profile-constants";

/** Its code never came, so nobody can answer: the course isn't added, and the page says why. */
function LostQuestion() {
  const { cancel } = usePlan().answer;
  useEffect(() => {
    showToast(
      "The course wasn’t added: a part of the page didn’t load. Load the page again, then try once more.",
      { isAlwaysSeen: true }
    );
    cancel();
  }, [cancel]);
  return null;
}

// `loading` gives it its own boundary: without one, nothing on the page can change while it is on its way.
const PlanQuestions = dynamic(
  () =>
    import("@/components/plan/plan-questions").then(
      (m) => m.PlanQuestions,
      () => LostQuestion
    ),
  { loading: () => null }
);

/** What stands between a course and the plan, fetched when there is something to ask: most visitors never open it. */
export function LazyQuestions({
  terms,
}: {
  terms: Record<MasterProgramTerm, string>;
}) {
  const { plan, question } = usePlan();
  return question && plan ? <PlanQuestions terms={terms} /> : null;
}

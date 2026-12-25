"use client";

import type { ReactNode } from "react";
import { usePlan } from "@/components/plan/plan-provider";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import { PlanFigure } from "./plan-figure";

/** How much is planned and what it looks like, with where it is kept below. */
export function PlanAmount({ children }: { children: ReactNode }) {
  const { evaluation, plan } = usePlan();
  return (
    <div className="where">
      <p>
        <b>{plan ? evaluation.totalCredits : 0} hp</b>
        {children}
      </p>
      <PlanFigure
        only={MASTER_PROGRAM_TERMS.flatMap((term) =>
          (plan?.terms[term] ?? []).map((course) => ({ course, term }))
        )}
      />
    </div>
  );
}

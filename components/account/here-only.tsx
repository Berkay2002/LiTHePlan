"use client";

import { usePlan } from "@/components/plan/plan-provider";
import { PlanAmount } from "./plan-amount";
import { useAccount } from "./use-account";

/** The reason for an account, in the student's own plan: what is only in this browser is gone with it. */
export function HereOnly() {
  const { evaluation } = usePlan();
  const { user } = useAccount();
  return (
    <div className="entrance-plan">
      {!user && evaluation.totalCredits > 0 ? (
        <PlanAmount>planned, in this browser only</PlanAmount>
      ) : null}
    </div>
  );
}

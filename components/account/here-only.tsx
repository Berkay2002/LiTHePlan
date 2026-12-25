"use client";

import { usePlan } from "@/components/plan/plan-provider";
import { useAccount } from "./use-account";

/** The reason for an account, in the student's own number: a plan that is only in this browser is gone with it. */
export function HereOnly() {
  const { evaluation, plan } = usePlan();
  const { user } = useAccount();
  return (
    <div className="entrance-plan">
      {plan && !user && evaluation.totalCredits > 0 ? (
        <p className="where">
          <b>{evaluation.totalCredits} hp</b>
          planned, in this browser only
        </p>
      ) : null}
    </div>
  );
}

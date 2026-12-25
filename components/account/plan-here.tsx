"use client";

import { useFreshPlan } from "@/components/plan/plan-provider";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import { PlanFigure } from "./plan-figure";
import { useAccount } from "./use-account";
import "./account.css";

/** What an account is about: how much the student has planned, what it looks like, and where it is kept today. */
export function PlanHere() {
  const { evaluation, plan, saved } = useFreshPlan();
  const { status, user } = useAccount();
  const credits = evaluation.totalCredits;
  // Without room in the browser the plan is gone with the page
  const here = saved ? "in this browser" : "on this page";
  const guest = `planned, ${here} only`;
  const mine = status === "saved" ? `${here} and your account` : here;
  const where = user ? mine : guest;
  if (plan && evaluation.totalCourses === 0) {
    return <p className="where">Nothing planned {here} yet</p>;
  }
  return (
    <div className="where" data-waiting={plan ? undefined : ""}>
      {/* The place is there from the start, the words when the browser has read the plan */}
      <p>
        <b>{plan ? `${credits} hp` : "\u00a0"}</b>
        {plan ? where : "\u00a0"}
      </p>
      <PlanFigure
        only={MASTER_PROGRAM_TERMS.flatMap((term) =>
          (plan?.terms[term] ?? []).map((course) => ({ course, term }))
        )}
      />
    </div>
  );
}

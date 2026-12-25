"use client";

import type { ReactNode } from "react";
import { PrintButton } from "@/components/shared-plan/print-button";
import type { PlanGoals } from "@/lib/plan-goals";
import { PlanCounting } from "./plan-counting";
import { usePlan } from "./plan-provider";

/** What the drawing means, where its numbers come from, and the way to start over. */
export function PlanFoot({
  children,
  goals,
  hasBoard,
}: {
  children?: ReactNode;
  goals: PlanGoals;
  hasBoard: boolean;
}) {
  const { clear, evaluation, programme } = usePlan();
  const isEmpty = evaluation.totalCourses === 0;
  const boardHint = `The number in an open place is how many ${programme ? "of your programme’s courses" : "courses"} fit there without a clash.`;
  const listHint = "An open number is a timetable block with no course.";
  return (
    <div className="wrap plan-foot">
      <div>
        <p>
          {isEmpty ? <b>Nothing in your plan yet. </b> : null}
          {hasBoard ? boardHint : listHint} Press it to see what fits.
        </p>
        <p className="plan-key">
          <span>
            <i data-kind="solid" /> avancerad nivå
          </span>{" "}
          <span>
            <i data-kind="open" /> grundnivå
          </span>
        </p>
        <PlanCounting
          goals={goals}
          programme={programme}
          voluntary={evaluation.uncountedCourses}
        />
      </div>
      {children}
      {isEmpty ? null : (
        <div className="plan-actions">
          <PrintButton />
          <button
            className="text-link"
            onClick={() => {
              clear();
              window.scrollTo({ behavior: "instant", top: 0 });
            }}
            type="button"
          >
            Empty the plan
          </button>
        </div>
      )}
    </div>
  );
}

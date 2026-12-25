"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePlan } from "@/components/plan/plan-provider";
import {
  dropPlanAside,
  type PlanAside,
  readPlansAside,
} from "@/lib/account-sync";
import { codesOf, encodePlan } from "@/lib/plan-link";
import { useAccount } from "./use-account";
import "./account.css";

const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "long" });

/** The plans that lost against another one. They open like a shared plan, and can be copied from there. */
export function PlansAside() {
  const { programme } = usePlan();
  const { status } = useAccount();
  const [plans, setPlans] = useState<PlanAside[]>([]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: an answer to "Which plan" can put one more aside
  useEffect(() => {
    try {
      setPlans(readPlansAside(window.localStorage));
    } catch {
      // A browser that stores nothing has put nothing aside
    }
  }, [status]);

  if (plans.length === 0) {
    return null;
  }
  return (
    <section>
      <h2>Plans put aside</h2>
      <div>
        <p>Kept in this browser when you chose another plan.</p>
        <ul className="aside-plans">
          {plans.map(({ at, from, plan }) => (
            <li key={at}>
              <span>
                <b>{plan.metadata.total_credits} hp</b> from{" "}
                {from === "account" ? "your account" : "this browser"},{" "}
                {day.format(new Date(at))}
              </span>
              <div className="aside-actions">
                {plan.metadata.total_credits > 0 ? (
                  <Link
                    className="text-link"
                    href={`/profile/${encodePlan(codesOf(plan.terms), programme)}`}
                  >
                    Open
                  </Link>
                ) : null}
                <button
                  className="text-link"
                  onClick={() => {
                    dropPlanAside(window.localStorage, at);
                    setPlans(plans.filter((other) => other.at !== at));
                  }}
                  type="button"
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

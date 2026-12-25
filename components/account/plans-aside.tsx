"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { usePlan } from "@/components/plan/plan-provider";
import { showToast } from "@/components/ui/toast";
import {
  dropPlanAside,
  PLANS_ASIDE_KEY,
  type PlanAside,
  readPlansAside,
} from "@/lib/account-sync";
import { codesOf, encodePlan } from "@/lib/plan-link";
import { useAccount } from "./use-account";
import { useFocusAfter } from "./use-focus-after";
import "./account.css";

const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "long" });

/** The browser tells the other tabs about a change, but not the one that made it. */
const tellThisTab = () =>
  window.dispatchEvent(new StorageEvent("storage", { key: PLANS_ASIDE_KEY }));

/** The plans that lost against another one. They open like a shared plan, and can be copied from there. */
export function PlansAside() {
  const router = useRouter();
  const { programme } = usePlan();
  const { status } = useAccount();
  const [plans, setPlans] = useState<PlanAside[]>([]);
  const [changes, setChanges] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  useFocusAfter(heading, changes);

  // biome-ignore lint/correctness/useExhaustiveDependencies: an answer to "Which plan" can put one more aside
  useEffect(() => {
    const read = () => {
      try {
        setPlans(readPlansAside(window.localStorage));
      } catch {
        // A browser that stores nothing has put nothing aside
      }
    };
    const onStorage = ({ key }: StorageEvent) => {
      if (key === PLANS_ASIDE_KEY || key === null) {
        read();
      }
    };
    read();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [status]);

  const linkTo = ({ plan }: PlanAside) =>
    `/profile/${encodePlan(codesOf(plan.terms), programme)}`;

  const remove = (aside: PlanAside) => {
    const { total_credits: credits } = aside.plan.metadata;
    const restore = dropPlanAside(window.localStorage, aside.at);
    const undo = () => {
      if (restore()) {
        tellThisTab();
        setChanges((count) => count + 1);
        return;
      }
      // The address holds the whole plan, so it isn't lost with the message
      if (credits > 0) {
        router.push(linkTo(aside));
      }
      showToast(
        credits > 0
          ? "This browser is full now. Save the address of this page."
          : "This browser has no room for the plan any more.",
        { action: { label: "Try again", onClick: undo } }
      );
    };
    tellThisTab();
    setChanges((count) => count + 1);
    showToast(`Plan of ${credits} hp removed`, {
      action: { label: "Undo", onClick: undo },
    });
  };

  if (plans.length === 0) {
    return null;
  }
  return (
    <section>
      <h2 ref={heading} tabIndex={-1}>
        Plans put aside
      </h2>
      <div>
        <p>Kept in this browser when you chose another plan.</p>
        <ul className="aside-plans">
          {plans.map((aside) => (
            <li key={aside.at}>
              <span>
                <b>{aside.plan.metadata.total_credits} hp</b> from{" "}
                {aside.from === "account" ? "your account" : "this browser"},{" "}
                {day.format(new Date(aside.at))}
              </span>
              <div className="aside-actions">
                {aside.plan.metadata.total_credits > 0 ? (
                  <Link className="text-link" href={linkTo(aside)}>
                    Open
                  </Link>
                ) : null}
                <button
                  className="text-link"
                  onClick={() => remove(aside)}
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

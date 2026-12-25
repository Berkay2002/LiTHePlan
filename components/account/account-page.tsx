"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { usePlan } from "@/components/plan/plan-provider";
import { Button, ButtonLink } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { deleteAccount } from "@/lib/account-auth";
import {
  dropPlanAside,
  type PlanAside,
  readPlansAside,
} from "@/lib/account-sync";
import { getAccountSync, signOut } from "@/lib/browser-account";
import { codesOf, encodePlan } from "@/lib/plan-link";
import { AccountState } from "./account-state";
import { Fault } from "./form";
import { PlanAmount } from "./plan-amount";
import { useAccount } from "./use-account";
import "./account.css";

const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "long" });

/** The plans that lost against another one. They open like a shared plan, and can be copied from there. */
function PlansAside() {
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

function SignOut() {
  const router = useRouter();
  const { evaluation } = usePlan();
  const { unsaved } = useAccount();
  const [isAsking, setIsAsking] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const leave = async (forget: boolean) => {
    setIsBusy(true);
    await signOut({ forget });
    router.push("/");
  };

  return (
    <>
      <Button
        aria-busy={isBusy}
        onClick={() => {
          if (evaluation.totalCredits > 0) {
            setIsAsking(true);
          } else if (!isBusy) {
            leave(false);
          }
        }}
        quiet
      >
        {isBusy ? "Signing out" : "Sign out"}
      </Button>
      <Sheet
        description={
          unsaved
            ? "Your latest changes haven’t reached your account. They are only in this browser."
            : "Your plan stays in your account."
        }
        footer={
          <>
            <Button
              aria-busy={isBusy}
              onClick={isBusy ? undefined : () => leave(false)}
            >
              Sign out and leave the plan here
            </Button>
            <Button
              aria-busy={isBusy}
              onClick={isBusy ? undefined : () => leave(true)}
              quiet
            >
              {unsaved
                ? "Sign out and lose the latest changes"
                : "Sign out and clear this browser"}
            </Button>
          </>
        }
        onClose={() => setIsAsking(false)}
        open={isAsking}
        title="Sign out"
      >
        <p>
          Is this a computer that others use too? Then clear the browser, so
          that the next person doesn’t find your plan in it.
        </p>
      </Sheet>
    </>
  );
}

function DeleteAccount({ onDeleted }: { onDeleted: () => void }) {
  const [isAsking, setIsAsking] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [fault, setFault] = useState<string | null>(null);

  const remove = async () => {
    setIsBusy(true);
    const answer = await deleteAccount();
    setIsBusy(false);
    if (answer) {
      setFault(answer);
    } else {
      onDeleted();
    }
  };

  return (
    <section>
      <h2>Delete the account</h2>
      <div>
        <p>
          Removes your address and the plan saved in the account, for good and
          at once. The plan in this browser stays.
        </p>
        <Button onClick={() => setIsAsking(true)} quiet>
          Delete my account
        </Button>
      </div>
      <Sheet
        description="This can’t be undone."
        footer={
          <>
            <Button aria-busy={isBusy} onClick={isBusy ? undefined : remove}>
              {isBusy ? "Deleting" : "Delete it"}
            </Button>
            <Button onClick={() => setIsAsking(false)} quiet>
              Keep the account
            </Button>
          </>
        }
        onClose={() => setIsAsking(false)}
        open={isAsking}
        title="Delete your account?"
      >
        <p>
          If you shared this plan with a link from the old site, that link stops
          working.
        </p>
        <Fault>{fault}</Fault>
      </Sheet>
    </section>
  );
}

/** Everything about the account in one place. Also shows what a guest has put aside. */
export function AccountPage() {
  const { evaluation, plan } = usePlan();
  const { status, user } = useAccount();
  const [isDeleted, setIsDeleted] = useState(false);

  if (isDeleted) {
    return (
      <div className="wrap account-page">
        <h1>Your account is deleted</h1>
        {evaluation.totalCredits > 0 ? (
          <>
            <p>The plan is still in this browser, and there only.</p>
            <div className="account-actions">
              <ButtonLink href="/profile/edit">My plan</ButtonLink>
              <Button
                onClick={() => getAccountSync().leave({ forget: true })}
                quiet
              >
                Clear this browser too
              </Button>
            </div>
          </>
        ) : (
          <ButtonLink href="/">All courses</ButtonLink>
        )}
      </div>
    );
  }
  if (!plan) {
    // Not known yet who this is
    return (
      <div className="wrap account-page">
        <h1>Your account</h1>
        <noscript>
          <p>Accounts need JavaScript, and it is off in this browser.</p>
        </noscript>
      </div>
    );
  }
  if (!user) {
    return (
      <div className="wrap account-page">
        <h1>Your account</h1>
        <p>You aren’t signed in.</p>
        <ButtonLink href="/login">Sign in</ButtonLink>
        <PlansAside />
      </div>
    );
  }
  return (
    <div className="wrap account-page">
      <div className="account-top">
        <header>
          <h1>Your account</h1>
          <p className="account-email">{user.email}</p>
          <div className="account-actions">
            <SignOut />
            <Link className="text-link" href="/new-password">
              Choose a new password
            </Link>
          </div>
        </header>
        <div>
          <PlanAmount>
            {status === "saved"
              ? "in this browser and your account"
              : "in this browser"}
          </PlanAmount>
          {status === "saved" ? null : <AccountState />}
        </div>
      </div>
      <PlansAside />
      <DeleteAccount onDeleted={() => setIsDeleted(true)} />
    </div>
  );
}

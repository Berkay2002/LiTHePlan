"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { usePlan } from "@/components/plan/plan-provider";
import { Button, ButtonLink } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { deleteAccount } from "@/lib/account-auth";
import { readSessionUser } from "@/lib/account-session";
import { getAccountSync, signOut, signOutIfGone } from "@/lib/browser-account";
import { AccountState } from "./account-state";
import { Fault } from "./form";
import { PlanHere } from "./plan-here";
import { PlansAside } from "./plans-aside";
import { useAccount } from "./use-account";
import "./account.css";

function SignOut() {
  const router = useRouter();
  const { evaluation, saved, setProgramme } = usePlan();
  const { unsaved } = useAccount();
  const [isAsking, setIsAsking] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const leave = async (forget: boolean) => {
    setIsBusy(true);
    await signOut({ forget });
    if (forget) {
      setProgramme(null);
    }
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
            ? `Your latest changes haven’t reached your account. They are only ${saved ? "in this browser" : "on this page"}.`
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
          Do others use this computer too? Then clear the browser, so that the
          next person doesn’t find your plan in it. Plans you have put aside go
          with it.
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

  // Too late to change one's mind while it is being deleted
  const close = () => isBusy || setIsAsking(false);

  return (
    <section>
      <h2>Delete the account</h2>
      <div>
        <p>
          Your address and the plan in your account are removed at once. The
          plan in this browser stays.
        </p>
        <Button onClick={() => setIsAsking(true)} quiet>
          Delete my account
        </Button>
      </div>
      <Sheet
        description="This can’t be undone."
        footer={
          <>
            <Button onClick={close}>Keep the account</Button>
            <Button
              aria-busy={isBusy}
              onClick={isBusy ? undefined : remove}
              quiet
            >
              {isBusy ? "Deleting" : "Delete it"}
            </Button>
          </>
        }
        onClose={close}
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

/** Who this is and what can be done to the left, the plan to the right. */
function Top({ children, title }: { children?: ReactNode; title: string }) {
  const { isPublic, status } = useAccount();
  return (
    <div className="account-top">
      <header>
        <h1 className="entrance-title">{title}</h1>
        {children}
      </header>
      <div>
        <PlanHere />
        {/* The plan says itself that it is saved */}
        {status === "saved" ? null : <AccountState />}
        {isPublic ? (
          <p className="account-note">
            This plan was saved on the old site. Anyone who has its old link can
            open it, also after you change it.
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Everything about the account in one place. Whoever comes here signed out is sent to sign in. */
export function AccountPage() {
  const router = useRouter();
  const { evaluation, plan, setProgramme } = usePlan();
  const { user } = useAccount();
  const [isDeleted, setIsDeleted] = useState(false);
  const [isSentOn, setIsSentOn] = useState(false);

  // Asks the cookie, once: signing out or deleting the account here has its own way on
  useEffect(() => {
    if (readSessionUser(document.cookie)) {
      // Without an answer the page shows what the browser knows
      signOutIfGone().catch(() => undefined);
    } else {
      setIsSentOn(true);
      router.replace("/login");
    }
  }, [router]);

  if (isDeleted) {
    return (
      <div className="wrap account-page">
        <Top title="Your account is deleted">
          {evaluation.totalCredits > 0 ? (
            <div className="account-actions">
              <ButtonLink href="/profile/edit">My plan</ButtonLink>
              <Button
                onClick={() => {
                  getAccountSync().leave({ forget: true });
                  setProgramme(null);
                }}
                quiet
              >
                Clear this browser too
              </Button>
            </div>
          ) : (
            <div className="account-actions">
              <ButtonLink href="/">All courses</ButtonLink>
            </div>
          )}
        </Top>
      </div>
    );
  }
  if (!plan || isSentOn) {
    // Not known yet who this is
    return (
      <div className="wrap account-page">
        <Top title="Your account">
          <noscript>
            <p className="account-email">
              Accounts need JavaScript, and it is off in this browser.
            </p>
          </noscript>
        </Top>
      </div>
    );
  }
  if (!user) {
    return (
      <div className="wrap account-page">
        <Top title="Your account">
          <p className="account-email">You are signed out.</p>
          <div className="account-actions">
            <ButtonLink href="/login">Sign in</ButtonLink>
          </div>
        </Top>
        <PlansAside />
      </div>
    );
  }
  return (
    <div className="wrap account-page">
      <Top title="Your account">
        <p className="account-email">{user.email}</p>
        <div className="account-actions">
          <SignOut />
          <Link className="text-link" href="/new-password">
            Choose a new password
          </Link>
        </div>
      </Top>
      <PlansAside />
      <DeleteAccount onDeleted={() => setIsDeleted(true)} />
    </div>
  );
}

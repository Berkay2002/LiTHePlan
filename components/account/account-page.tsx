"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useFreshPlan, usePlan } from "@/components/plan/plan-provider";
import { Button, ButtonLink } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { showToast } from "@/components/ui/toast";
import { deleteAccount } from "@/lib/account-auth";
import { readSessionUser } from "@/lib/account-session";
import { readPlansAside } from "@/lib/account-sync";
import { getAccountSync, signOut, signOutIfGone } from "@/lib/browser-account";
import { forgetMaybe, useMaybe } from "@/lib/maybe-list";
import { AccountState } from "./account-state";
import { Fault } from "./form";
import { PlanHere } from "./plan-here";
import { PlansAside } from "./plans-aside";
import { useAccount } from "./use-account";
import { useFocusAfter } from "./use-focus-after";
import "./account.css";

const hasPlansAside = () => {
  try {
    return readPlansAside(window.localStorage).length > 0;
  } catch {
    // A browser that stores nothing has put nothing aside
    return false;
  }
};

function SignOut() {
  const router = useRouter();
  const { evaluation, saved, setProgramme } = usePlan();
  const { unsaved } = useAccount();
  const maybe = useMaybe();
  const hasPlan = evaluation.totalCredits > 0;
  const staying = hasPlan
    ? "Your plan stays in your account."
    : "Your account stays as it is.";
  const [isAsking, setIsAsking] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const leave = async (forget: boolean) => {
    setIsBusy(true);
    await signOut({ forget });
    if (forget) {
      setProgramme(null);
      forgetMaybe();
      // Also takes the place of a message with an Undo for something that is gone now
      showToast("Signed out, and this browser is cleared");
    }
    router.push("/courses");
  };

  return (
    <>
      <Button
        aria-busy={isBusy}
        onClick={() => {
          if (hasPlan || maybe.ids.length > 0 || hasPlansAside()) {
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
            : staying
        }
        footer={
          <>
            <Button
              aria-busy={isBusy}
              onClick={isBusy ? undefined : () => leave(false)}
            >
              Sign out and leave everything here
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
          Does anyone else use this device? Then clear the browser, so that the
          next person doesn’t find your plan, the plans you have put aside or
          the courses you marked Maybe.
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

/** After the account is gone. The plan here may be the last one there is, so it can be taken back. */
function ClearBrowser() {
  const { programme, setProgramme } = usePlan();
  const maybe = useMaybe();

  const clear = () => {
    const putBackPlans = getAccountSync().forget();
    setProgramme(null);
    forgetMaybe();

    const putBack = () => {
      const result = putBackPlans();
      if (result === "no room") {
        showToast("This browser has no room for all of it any more.", {
          action: { label: "Try again", onClick: putBack },
        });
        return;
      }
      setProgramme(programme);
      for (const id of maybe.ids) {
        maybe.toggle(id);
      }
      if (result === "aside") {
        showToast(
          "There is a newer plan here now. The old one is put aside: you find it where you sign in."
        );
      }
    };
    showToast("This browser is cleared", {
      action: { label: "Undo", onClick: putBack },
    });
  };

  return (
    <Button onClick={clear} quiet>
      Clear this browser too
    </Button>
  );
}

/** Who this is and what can be done to the left, the plan to the right. */
function Top({
  children,
  done = false,
  title,
}: {
  children?: ReactNode;
  /** What the student has just done, when the button for it is gone. */
  done?: string | false;
  title: string;
}) {
  const { isPublic, status } = useAccount();
  const heading = useRef<HTMLHeadingElement>(null);
  useFocusAfter(heading, done);
  return (
    <div className="account-top">
      <header>
        <h1 className="entrance-title" ref={heading} tabIndex={-1}>
          {title}
        </h1>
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

/** Everything about the account in one place. */
export function AccountPage() {
  const { evaluation, plan } = useFreshPlan();
  const { user } = useAccount();
  const [isDeleted, setIsDeleted] = useState(false);

  useEffect(() => {
    if (readSessionUser(document.cookie)) {
      // Without an answer the page shows what the browser knows
      signOutIfGone().catch(() => undefined);
    }
  }, []);

  if (isDeleted) {
    const hasPlan = evaluation.totalCredits > 0;
    return (
      <div className="wrap account-page">
        <Top
          done={hasPlan ? "deleted" : "cleared"}
          title="Your account is deleted"
        >
          {hasPlan ? (
            <div className="account-actions">
              <ButtonLink href="/profile/edit">My plan</ButtonLink>
              <ClearBrowser />
            </div>
          ) : (
            <div className="account-actions">
              <ButtonLink href="/courses">All courses</ButtonLink>
            </div>
          )}
        </Top>
      </div>
    );
  }
  if (!plan) {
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

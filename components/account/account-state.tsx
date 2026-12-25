"use client";

import { usePlan } from "@/components/plan/plan-provider";
import { getAccountSync } from "@/lib/browser-account";
import { useAccount } from "./use-account";
import "./account.css";

const PROBLEMS = {
  unreachable: "Your account doesn’t answer.",
  unreadable:
    "The plan in your account can’t be read, so it has been left as it is.",
};

const NOT_SAVED = "Not saved to your account.";

const WORDS = {
  ask: "Your account has another plan, so nothing is saved there now.",
  loading: "Reading your account",
  off: "",
  problem: "",
  saved: "Saved to your account",
  saving: "Saving to your account",
};

/** One line about the plan and the account. Nothing at all for guests. */
export function AccountState() {
  const { problem, question, status, unsaved, user } = useAccount();
  const { saved } = usePlan();
  if (!user) {
    return null;
  }
  // Stays through the new attempts, until one has worked
  const failed = status === "ask" ? null : problem;
  // Without room in the browser either, the plan's own message says what that means
  const notSaved = saved
    ? `${NOT_SAVED} Your plan is saved in this browser.`
    : NOT_SAVED;
  const isFirst = status === "ask" && !question?.theirs;
  const words = failed
    ? (unsaved && notSaved) || PROBLEMS[failed]
    : (isFirst && "The plan in this browser isn’t in your account.") ||
      WORDS[status];

  return (
    <p className="account-state" role="status">
      {words}{" "}
      {failed ? (
        <button
          className="text-link"
          onClick={() => getAccountSync().refresh()}
          type="button"
        >
          {status === "problem" ? "Try again" : "Trying"}
        </button>
      ) : null}
      {status === "ask" ? (
        <button
          className="text-link"
          onClick={() => getAccountSync().postpone(false)}
          type="button"
        >
          {isFirst ? "Choose what to do with it" : "Choose which to keep"}
        </button>
      ) : null}
    </p>
  );
}

"use client";

import { getAccountSync } from "@/lib/browser-account";
import { useAccount } from "./use-account";
import "./account.css";

const PROBLEMS = {
  unreachable: "Your account doesn’t answer.",
  unreadable:
    "The plan in your account can’t be read, so it has been left as it is.",
};

/** One line about the plan and the account. Nothing at all for guests. */
export function AccountState() {
  const { problem, status, unsaved, user } = useAccount();
  if (!user) {
    return null;
  }
  const words = {
    ask: "Your account has another plan, so nothing is saved there now.",
    loading: "Reading your account",
    off: "",
    problem: `${unsaved ? "Not saved to your account. Your plan is saved in this browser." : PROBLEMS[problem ?? "unreachable"]}`,
    saved: "Saved to your account",
    saving: "Saving to your account",
  }[status];

  return (
    <p className="account-state" role="status">
      {words}{" "}
      {status === "problem" ? (
        <button
          className="text-link"
          onClick={() => getAccountSync().refresh()}
          type="button"
        >
          Try again
        </button>
      ) : null}
      {status === "ask" ? (
        <button
          className="text-link"
          onClick={() => getAccountSync().postpone(false)}
          type="button"
        >
          Choose which to keep
        </button>
      ) : null}
    </p>
  );
}

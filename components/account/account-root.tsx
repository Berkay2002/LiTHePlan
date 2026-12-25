"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { startAccount } from "@/lib/browser-account";
import { useAccount } from "./use-account";

// Almost nobody is ever asked, so nobody else loads the sheet
const WhichPlan = dynamic(
  () =>
    import("./which-plan").then(
      (module) => module.WhichPlan,
      // Without a network the page goes on, nothing is saved to the account, and the question comes at the next visit
      () => () => null
    ),
  // Without this the whole page stands still until the sheet has arrived
  { loading: () => null }
);

/** Stands once, in the layout. Saves the plan to the account of whoever is signed in, and asks when there are two. */
export function AccountRoot() {
  const { question } = useAccount();
  const [hasAsked, setHasAsked] = useState(false);
  useEffect(startAccount, []);
  useEffect(() => {
    if (question) {
      setHasAsked(true);
    }
  }, [question]);
  return hasAsked ? <WhichPlan /> : null;
}

"use client";

import { useEffect } from "react";
import { startAccount } from "@/lib/browser-account";
import { WhichPlan } from "./which-plan";

/** Stands once, in the layout. Saves the plan to the account of whoever is signed in, and asks when there are two. */
export function AccountRoot({
  masterCodes,
}: {
  /** Programmes whose terms 7, 8, 9 are called 1, 2, 3. */
  masterCodes: readonly string[];
}) {
  useEffect(startAccount, []);
  return <WhichPlan masterCodes={masterCodes} />;
}

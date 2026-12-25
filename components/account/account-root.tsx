"use client";

import { useEffect } from "react";
import { startAccount } from "@/lib/browser-account";
import { WhichPlan } from "./which-plan";

/** Stands once, in the layout. Saves the plan to the account of whoever is signed in, and asks when there are two. */
export function AccountRoot() {
  useEffect(startAccount, []);
  return <WhichPlan />;
}

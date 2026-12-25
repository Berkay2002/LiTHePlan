"use client";

import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { readPlansAside } from "@/lib/account-sync";
import { codesOf, encodePlan } from "@/lib/plan-link";

const PROGRAMME_IN_LINK = /^\/profile\/(?:6[A-Z]{4}_)?/;

const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "long" });

/** The day this browser put the plan on the page aside; null when the plan is somebody else's. */
export function usePutAside(): string | null {
  const path = usePathname();
  const [on, setOn] = useState<string | null>(null);
  useEffect(() => {
    try {
      const codes = path.replace(PROGRAMME_IN_LINK, "");
      const aside = readPlansAside(window.localStorage).find(
        ({ plan }) => encodePlan(codesOf(plan.terms)) === codes
      );
      setOn(
        aside ? day.format(new Date(aside.at)).replaceAll(" ", "\u00a0") : null
      );
    } catch {
      // A browser that stores nothing has put nothing aside
    }
  }, [path]);
  return on;
}

/** Who the plan comes from. The server can't know that it is the reader's own. */
export function SharedFrom({ children }: { children: ReactNode }) {
  const putAside = usePutAside();
  return (
    <p className="shared-from">
      {putAside
        ? `A plan of your own that you put aside on ${putAside}.`
        : children}
    </p>
  );
}

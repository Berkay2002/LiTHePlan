"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useFreshPlan } from "@/components/plan/plan-provider";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import {
  keepReplacedPlan,
  planKey,
  type ReplacedPlan,
  readReplacedPlan,
} from "@/lib/plan-backup";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import type { StudentProfileTerms } from "@/types/profile";
import { usePutAside } from "./shared-from";

const countCourses = (count: number) =>
  `${count} ${count === 1 ? "course" : "courses"}`;

const readBackup = (): ReplacedPlan | null => {
  try {
    return readReplacedPlan(window.localStorage);
  } catch {
    return null;
  }
};

/** Puts the shared plan in place of the reader's own, which is asked about first, kept, and given back on request. */
export function CopyPlan({
  programme,
  terms,
}: {
  programme: string | null;
  terms: StudentProfileTerms;
}) {
  const plan = useFreshPlan();
  const isPutAside = usePutAside() !== null;
  const [isAsking, setIsAsking] = useState(false);
  const [isRefused, setIsRefused] = useState(false);
  const [isBack, setIsBack] = useState(false);
  const status = useRef<HTMLDivElement>(null);
  const common = useRef<HTMLParagraphElement>(null);
  const { evaluation, plan: own } = plan;

  const shared = MASTER_PROGRAM_TERMS.flatMap((term) => terms[term]);
  const inCommon = shared.filter(({ id }) => plan.termOf(id)).length;
  const isSame = own !== null && planKey(own) === planKey({ terms });
  const backup = isSame ? readBackup() : null;
  const before = backup?.replacedBy === planKey({ terms }) ? backup.plan : null;

  const put = (next: StudentProfileTerms) => {
    if (!own) {
      return;
    }
    let isKept = false;
    try {
      isKept = keepReplacedPlan(window.localStorage, own, { terms: next });
    } catch {
      // The browser gives no storage at all.
    }
    setIsAsking(false);
    setIsRefused(!isKept && evaluation.totalCourses > 0);
    if (isKept || evaluation.totalCourses === 0) {
      setIsBack(next !== terms);
      plan.replaceAll(next);
      if (!plan.programme && programme) {
        plan.setProgramme(programme);
      }
    }
    // The button that was pressed is gone by now.
    requestAnimationFrame(() =>
      (status.current?.textContent ? status : common).current?.focus()
    );
  };

  return (
    <div className="copy-plan">
      <div ref={status} role="status" tabIndex={-1}>
        {isSame ? <p className="copy-plan-now">This is your plan.</p> : null}
        {isRefused ? (
          <p className="copy-plan-refused">
            Your browser wouldn’t keep a copy of your own plan, so nothing was
            replaced.
          </p>
        ) : null}
      </div>
      {isSame ? (
        <p className="copy-plan-links">
          <Link className="text-link" href="/profile/edit">
            Open my plan
          </Link>
          {before ? (
            <button
              className="text-link"
              onClick={() => put(before.terms)}
              type="button"
            >
              Take my old plan back
            </button>
          ) : null}
        </p>
      ) : (
        <>
          <Button
            disabled={!own}
            onClick={() =>
              evaluation.totalCourses > 0 ? setIsAsking(true) : put(terms)
            }
          >
            {isPutAside ? "Take this plan back" : "Copy to my plan"}
          </Button>
          <p className="copy-plan-common" ref={common} tabIndex={-1}>
            {isBack ? "Your old plan is back. " : null}
            {inCommon > 0
              ? `${inCommon} of these ${inCommon === 1 ? "is" : "are"} in your plan too.`
              : null}
          </p>
        </>
      )}
      <Sheet
        description={`Your plan has ${countCourses(evaluation.totalCourses)}, ${evaluation.totalCredits} hp. This one takes its place.`}
        footer={
          <>
            <Button onClick={() => put(terms)}>Replace my plan</Button>
            <Button onClick={() => setIsAsking(false)} quiet>
              Keep mine
            </Button>
          </>
        }
        onClose={() => setIsAsking(false)}
        open={isAsking}
        title="Replace your own plan?"
      >
        <p>
          Your own plan is kept in this browser. You can take it back on this
          page.
        </p>
      </Sheet>
    </div>
  );
}

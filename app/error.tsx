"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { useFreshPlan } from "@/components/plan/plan-provider";
import { SiteHeader } from "@/components/site/site-header";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  MASTER_PROGRAM_TARGET_CREDITS,
  MASTER_PROGRAM_TERMS,
} from "@/lib/profile-constants";
import { termNumber } from "@/lib/term-names";
import "@/components/states/states.css";

/** One page broke; the frame and the plan are still there. The plan is written out, not drawn: the drawing may be what broke. */
export default function ErrorPage({ reset }: { reset: () => void }) {
  const router = useRouter();
  const { evaluation, plan, programme, saved } = useFreshPlan();
  const kind = programme?.startsWith("6M") ? "master" : "civilingenjör";
  const hasPlan = plan !== null && evaluation.totalCourses > 0;

  return (
    <>
      <SiteHeader />
      <main className="wrap state" id="content">
        <div className="state-words">
          <h1>This page stopped working</h1>
          <p>
            {hasPlan && saved
              ? "Your plan is still saved in this browser. If it keeps happening, start from the course list."
              : "Try again. If it keeps happening, start from the course list."}
          </p>
          <div className="state-actions">
            <Button
              onClick={() =>
                startTransition(() => {
                  router.refresh();
                  reset();
                })
              }
            >
              Try again
            </Button>
            <ButtonLink href="/courses" quiet>
              All courses
            </ButtonLink>
          </div>
        </div>
        {hasPlan ? (
          <section className="state-list">
            <h2>
              Your plan, {evaluation.totalCredits} of{" "}
              {MASTER_PROGRAM_TARGET_CREDITS} hp
            </h2>
            <ul>
              {MASTER_PROGRAM_TERMS.map((term) => (
                <li className="state-row" key={term}>
                  <span className="state-large state-count">
                    {evaluation.termEvaluations.find(
                      (value) => value.term === term
                    )?.totalCredits ?? 0}
                  </span>
                  <span>
                    <span>hp in term {termNumber(term, kind)}</span>
                    <span className="state-codes">
                      {plan.terms[term].map(({ id }) => (
                        <span key={id}>{id}</span>
                      ))}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </main>
      {/* Not the whole footer: it reads the catalogue, a megabyte this page would have to load. */}
      <footer className="site-footer">
        <div className="wrap">
          <p>Unofficial, and not affiliated with Linköping University.</p>
        </div>
      </footer>
    </>
  );
}

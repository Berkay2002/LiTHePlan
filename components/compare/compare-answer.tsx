"use client";

import type { ReactNode } from "react";
import { joinWords } from "@/components/plan/places";
import { usePlan } from "@/components/plan/plan-provider";
import { ReaderBoard } from "@/components/shared-plan/reader-board";
import { asProfile, describeIssue } from "@/components/shared-plan/words";
import { foldTerms } from "@/lib/compare";
import { findPlanIssues } from "@/lib/plan-checks";
import type { ListedCourse } from "@/types/course";
import { describeForMasters, describeVerdict, forStudent } from "./words";

/** Can I take them all, and when? The answer in words, and their times laid over each other. */
export function CompareAnswer({
  children,
  courses: all,
}: {
  /** The courses by name: beside the terms where there is room. */
  children: ReactNode;
  courses: ListedCourse[];
}) {
  const { programme } = usePlan();
  const { courses, nameTerm } = forStudent(all, programme);
  const { how, reasons, title } = describeVerdict(courses, nameTerm);
  const parts = foldTerms(courses);
  const forMasters = describeForMasters(all, programme);
  return (
    <>
      <div className="compare-answer">
        <h1>
          {title} {how ? <span className="light">{how}</span> : null}
        </h1>
        {reasons.map((reason) => (
          <p key={reason}>{reason}</p>
        ))}
        {forMasters ? (
          <p className="compare-same">
            {forMasters}{" "}
            <a className="text-link needs-script" href="#programme">
              Choose your programme
            </a>
          </p>
        ) : null}
      </div>
      <div className="compare-terms" data-parts={parts.length}>
        {parts.map(({ courses: here, terms }) => {
          const [term] = terms;
          const profile = asProfile({ 7: [], 8: [], 9: [], [term]: here });
          const clashes = findPlanIssues(profile, null).filter(
            ({ type }) => type === "clash"
          );
          return (
            <section key={term}>
              <h2>Term {joinWords(terms.map(nameTerm), "or")}</h2>
              <ReaderBoard courses={here} isMarked={false} term={term} />
              {clashes.map((issue) => (
                <p key={JSON.stringify(issue)}>
                  {describeIssue(issue, nameTerm, {
                    inPlan: new Map(),
                    programme: null,
                  })}
                </p>
              ))}
            </section>
          );
        })}
        <div className="compare-chosen">{children}</div>
      </div>
    </>
  );
}

"use client";

import type { ReactNode } from "react";
import { joinWords } from "@/components/plan/places";
import { usePlan } from "@/components/plan/plan-provider";
import { ReaderBoard } from "@/components/shared-plan/reader-board";
import { asProfile, describeIssue } from "@/components/shared-plan/words";
import { drawTerms } from "@/lib/compare";
import { findPlanIssues } from "@/lib/plan-checks";
import type { ListedCourse } from "@/types/course";
import {
  describeForMasters,
  describeVerdict,
  forStudent,
  keepTerms,
} from "./words";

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
  const student = forStudent(all, programme);
  const { courses, nameTerm } = student;
  const { how, reasons, title } = describeVerdict(student);
  const { against, answer } = drawTerms(courses);
  // First where they stand when they fit, then the time that can't hold them all
  const parts = [
    ...answer.map((part) => ({ ...part, heading: "Term" })),
    ...against.map((part) => ({
      ...part,
      heading: `Not ${courses.length === 2 ? "both" : "all"} in term`,
    })),
  ];
  const forMasters = describeForMasters(all, programme);
  return (
    <>
      <div className="compare-answer">
        <h1>
          {title} {how ? <span className="light">{keepTerms(how)}</span> : null}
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
        {parts.map(({ courses: here, heading, terms }) => {
          const [term] = terms;
          const profile = asProfile({ 7: [], 8: [], 9: [], [term]: here });
          const clashes = findPlanIssues(profile, null).filter(
            ({ type }) => type === "clash"
          );
          return (
            <section key={`${heading} ${term}`}>
              <h2>
                {heading} {joinWords(terms.map(nameTerm), "or")}
              </h2>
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

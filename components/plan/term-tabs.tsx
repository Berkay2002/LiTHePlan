"use client";

import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import { creditsIn } from "@/lib/profile-evaluation";
import { usePlan } from "./plan-provider";
import { TermFigure } from "./term-figure";

/** The three terms as small pictures. On a phone one of them at a time is shown below. */
export function TermTabs({
  onChoose,
  shown,
}: {
  onChoose: (term: MasterProgramTerm) => void;
  shown: MasterProgramTerm;
}) {
  const { evaluation, issues, plan, termNumber } = usePlan();
  return (
    <div className="term-tabs-track">
      <div className="wrap term-tabs">
        {MASTER_PROGRAM_TERMS.map((term) => (
          <button
            aria-pressed={term === shown}
            key={term}
            onClick={() => onChoose(term)}
            type="button"
          >
            <TermFigure courses={plan?.terms[term] ?? []} term={term} />
            <span>
              <b>Term {termNumber(term)}</b>
              {issues.some(
                (issue) => issue.type === "clash" && issue.term === term
              ) ? (
                <span className="mark">Clash</span>
              ) : (
                <span className={plan ? undefined : "invisible"}>
                  {creditsIn(evaluation, term)} hp
                </span>
              )}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

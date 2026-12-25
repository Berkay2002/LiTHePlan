import { catalogue } from "@/lib/catalogue";
import { findPlanIssues } from "@/lib/plan-checks";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import { evaluateProfile } from "@/lib/profile-evaluation";
import type { SharedPlan } from "@/lib/shared-plan";
import { termNumber } from "@/lib/term-names";
import { CopyPlan } from "./copy-plan";
import { GoneCourses } from "./gone-courses";
import { Ways } from "./no-plan";
import { PlanPaper } from "./plan-paper";
import { PrintButton } from "./print-button";
import { ReaderBoard } from "./reader-board";
import { SharedFrom } from "./shared-from";
import {
  asProfile,
  countCourses,
  coursesIn,
  describeIssue,
  describeLevel,
  describeNotices,
  formatDate,
  type NameTerm,
  nameInText,
  unitOf,
} from "./words";
import "./shared-plan.css";

export function LevelKey() {
  return (
    <p className="level-key">
      <span data-level="advanced">avancerad nivå</span>
      <span data-level="first">grundnivå</span>
    </p>
  );
}

/** What somebody else has chosen: every name at the time it takes. */
export function SharedPlanView({
  address,
  plan,
}: {
  /** The page's own, without https://, for the paper version. */
  address: string;
  plan: SharedPlan;
}) {
  const profile = asProfile(plan.terms);
  const evaluation = evaluateProfile(profile);
  const inPlan = coursesIn(plan.terms);
  const issues = findPlanIssues(profile, inPlan);
  const name: NameTerm = (term) =>
    termNumber(term, plan.programme?.kind ?? "civilingenjör");
  const count = evaluation.totalCourses;

  const notices = count > 0 ? describeNotices(plan, issues, evaluation) : [];

  return (
    <>
      <div className="shared-view">
        <div className="wrap shared-head">
          <div className="shared-title">
            <h1 data-long={(plan.name?.length ?? 0) > 30 ? "" : undefined}>
              {plan.name ?? (count > 0 ? countCourses(count) : "An old plan")}
              {count > 0 ? null : (
                <span className="light">
                  None of its courses are in the list today
                </span>
              )}
            </h1>
            <SharedFrom>
              Someone{" "}
              {plan.programme ? `in ${nameInText(plan.programme)} ` : ""}
              shared this plan with you.
              {plan.savedOn
                ? ` It was saved on ${formatDate(plan.savedOn)}.`
                : ""}
            </SharedFrom>
          </div>
          {count > 0 ? (
            <p className="shared-sum">
              <b>{evaluation.totalCredits}</b>{" "}
              <span>
                {unitOf(evaluation.totalCredits)}
                {plan.name ? ` in ${countCourses(count)}` : ""}
                <br />
                {describeLevel(evaluation.advancedCredits)}
              </span>
            </p>
          ) : null}
          {count > 0 ? (
            <CopyPlan
              programme={plan.programme?.code ?? null}
              terms={plan.terms}
            />
          ) : (
            <Ways />
          )}
          {notices.length > 0 ? (
            <ul className="shared-notices">
              {notices.map((notice, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: the list never changes on the page
                <li key={index}>{notice}</li>
              ))}
            </ul>
          ) : null}
        </div>

        {count > 0 ? (
          <div className="wrap">
            <LevelKey />
            <div className="shared-terms">
              {MASTER_PROGRAM_TERMS.map((term, index) => {
                const { totalCredits } = evaluation.termEvaluations[index];
                const notes = issues.filter(
                  (issue) => "term" in issue && issue.term === term
                );
                return (
                  <section
                    aria-labelledby={`shared-term-${term}`}
                    className="shared-term"
                    key={term}
                  >
                    <div className="shared-term-head">
                      <h2 id={`shared-term-${term}`}>Term {name(term)}</h2>
                      <p>{catalogue.terms[term]}</p>
                      <b>{totalCredits} hp</b>
                    </div>
                    <ReaderBoard
                      before={
                        term === 7
                          ? undefined
                          : plan.terms[(term - 1) as MasterProgramTerm]
                      }
                      courses={plan.terms[term]}
                      term={term}
                    />
                    {notes.length > 0 ? (
                      <ul className="shared-notes">
                        {notes.map((issue) => (
                          <li key={JSON.stringify(issue)}>
                            {describeIssue(issue, name, {
                              inPlan,
                              leftOut: evaluation.leftOut,
                              programme: plan.programme,
                            })}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </section>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="wrap shared-foot">
          <GoneCourses courses={plan.gone} nameTerm={name} />
          {count > 0 ? <PrintButton /> : null}
        </div>
      </div>
      {count > 0 ? (
        <PlanPaper
          address={address}
          programme={plan.programme}
          readOn={catalogue.builtAt}
          terms={plan.terms}
        />
      ) : null}
    </>
  );
}

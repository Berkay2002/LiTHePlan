"use client";

import { LinkSimpleIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { usePlan } from "@/components/plan/plan-provider";
import type { PlanIssue } from "@/lib/plan-checks";
import { encodePlan } from "@/lib/plan-link";
import {
  MASTER_PROGRAM_MIN_ADVANCED_CREDITS,
  MASTER_PROGRAM_MIN_AREA_CREDITS,
  MASTER_PROGRAM_TARGET_CREDITS,
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import type { Course } from "@/types/course";
import { CourseSheet } from "./course-sheet";
import { land } from "./flight";
import { LargeBoard } from "./large-board";
import type { Place } from "./places";
import { PlanQuestions } from "./plan-questions";
import { usePlaceCounts } from "./use-plan-places";

const PIECE = 6;

/** Credits as places of 6 hp: solid for avancerad nivå, outlined for grundnivå, open for what is left. */
function Credits({
  children,
  needed,
  open = 0,
  solid,
}: {
  children: ReactNode;
  needed: number;
  open?: number;
  solid: number;
}) {
  const places = Math.ceil(Math.max(needed, solid + open) / PIECE);
  return (
    <div className="credits">
      <p>
        <b>{solid + open}</b>
        <span>{children}</span>
      </p>
      <div aria-hidden="true" className="credits-places">
        {Array.from({ length: places }, (_, index) => {
          const start = index * PIECE;
          const kind =
            start + PIECE <= solid
              ? "solid"
              : start + PIECE <= solid + open
                ? "open"
                : "gap";
          const part = Math.max(0, solid + open - start) / PIECE;
          return (
            <span className={`credits-${kind}`} key={start}>
              {kind === "gap" && part > 0 ? (
                <i style={{ width: `${part * 100}%` }} />
              ) : null}
            </span>
          );
        })}
      </div>
    </div>
  );
}

const describeIssue = (issue: PlanIssue): string => {
  switch (issue.type) {
    case "clash":
      return `${issue.courseIds.join(" and ")} share term ${issue.term}, period ${issue.period}, block ${issue.blocks.join(" and ")}.`;
    case "excluded":
      return `${issue.courseIds.join(" and ")} can’t both count in a degree.`;
    case "not-given":
      return issue.otherAutumn
        ? `${issue.courseId} is listed for term ${issue.givenIn.join(" and ")}, not term ${issue.term}. Ask whether you can read it then.`
        : `${issue.courseId} isn’t given in term ${issue.term}.`;
    default:
      return `${issue.courseId} isn’t in the course list any more.`;
  }
};

const issueCourses = (issue: PlanIssue) =>
  "courseIds" in issue ? issue.courseIds : [issue.courseId];

export function PlanPage({
  terms,
}: {
  terms: Record<MasterProgramTerm, string>;
}) {
  const {
    clear,
    evaluation,
    issues,
    plan,
    programme,
    saved,
    termOf,
  } = usePlan();
  const counts = usePlaceCounts();
  const router = useRouter();
  const [openCourse, setOpenCourse] = useState<Course | null>(null);
  const board = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (plan && board.current) {
      land(board.current, (id) => termOf(id) !== null);
    }
  }, [plan, termOf]);

  const goToPlace = ({ block, period, term }: Place) =>
    router.push(`/?term=${term}&period=${period}&block=${block}&fits=1`);

  const share = async () => {
    if (!plan) {
      return;
    }
    const ids = (term: MasterProgramTerm) =>
      plan.terms[term].map(({ id }) => id);
    const url = `${window.location.origin}/profile/${encodePlan({ 7: ids(7), 8: ids(8), 9: ids(9) })}`;
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: "My plan", url });
      } else {
        await navigator.clipboard.writeText(url);
        toast("Link copied. It holds the whole plan.", { id: "plan" });
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        toast(url, { duration: 20_000, id: "plan" });
      }
    }
  };

  const [bestArea] = evaluation.advancedByArea;
  const isEmpty = plan !== null && evaluation.totalCourses === 0;
  const { advancedCredits, remainingCredits, totalCredits } = evaluation;
  const missingAdvanced = Math.max(
    0,
    MASTER_PROGRAM_MIN_ADVANCED_CREDITS - advancedCredits
  );
  let left = `${MASTER_PROGRAM_TARGET_CREDITS} hp and ${MASTER_PROGRAM_MIN_ADVANCED_CREDITS} hp avancerad nivå are reached.`;
  if (remainingCredits > 0) {
    left = `${remainingCredits} hp left`;
    if (missingAdvanced > 0) {
      left += `, at least ${missingAdvanced} of them avancerad nivå`;
    }
    left += ".";
  } else if (missingAdvanced > 0) {
    left = `${missingAdvanced} hp more has to be avancerad nivå.`;
  }

  return (
    <>
      <div className="wrap plan-head">
        <div className="plan-title">
          <h1>My plan</h1>
          <p>
            {isEmpty
              ? "Nothing here yet. Each number below is how many courses fit that place: press one to see them."
              : left}
          </p>
          <div className="plan-actions">
            {isEmpty ? (
              <Link className="button" href="/">
                Find courses
              </Link>
            ) : (
              <button
                className="button"
                disabled={!plan}
                onClick={share}
                type="button"
              >
                <LinkSimpleIcon aria-hidden="true" size={20} weight="bold" />
                Share by link
              </button>
            )}
          </div>
        </div>
        <div className="plan-credits">
          <Credits
            needed={MASTER_PROGRAM_TARGET_CREDITS}
            open={totalCredits - advancedCredits}
            solid={advancedCredits}
          >
            of {MASTER_PROGRAM_TARGET_CREDITS} hp
          </Credits>
          <Credits
            needed={MASTER_PROGRAM_MIN_ADVANCED_CREDITS}
            solid={advancedCredits}
          >
            of {MASTER_PROGRAM_MIN_ADVANCED_CREDITS} hp avancerad nivå
          </Credits>
          {bestArea ? (
            <Credits
              needed={MASTER_PROGRAM_MIN_AREA_CREDITS}
              solid={bestArea.credits}
            >
              of {MASTER_PROGRAM_MIN_AREA_CREDITS} hp in one huvudområde (
              {bestArea.area})
            </Credits>
          ) : null}
        </div>
      </div>

      {saved ? null : (
        <p className="wrap notice">
          This browser doesn’t let the page save. Copy the link to keep the
          plan.
        </p>
      )}
      {issues.length > 0 ? (
        <ul aria-label="To look at" className="wrap issues">
          {issues.map((issue) => (
            <li key={describeIssue(issue)}>
              <p>
                <span className="mark">
                  {issue.type === "clash" ? "Clash" : "Check"}
                </span>{" "}
                {describeIssue(issue)}
              </p>
              <span className="issue-actions">
                {issueCourses(issue).map((id) => {
                  const term = termOf(id);
                  const course =
                    term && plan?.terms[term].find((value) => value.id === id);
                  return course ? (
                    <button
                      className="text-link"
                      key={id}
                      onClick={() => setOpenCourse(course)}
                      type="button"
                    >
                      Change {id}
                    </button>
                  ) : null;
                })}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="wrap plan-board" ref={board}>
        {MASTER_PROGRAM_TERMS.map((term) => (
          <section aria-labelledby={`term-${term}`} key={term}>
            <div className="plan-term-head">
              <h2 id={`term-${term}`}>Term {term}</h2>
              <p>{terms[term]}</p>
              <p className="plan-term-credits">
                {evaluation.termEvaluations.find((value) => value.term === term)
                  ?.totalCredits ?? 0}{" "}
                hp
              </p>
            </div>
            <LargeBoard
              counts={counts}
              courses={plan?.terms[term] ?? []}
              onCourse={setOpenCourse}
              onPlace={goToPlace}
              term={term}
            />
          </section>
        ))}
      </div>

      <div className="wrap plan-foot">
        <p>
          The number in an open place is how many{" "}
          {programme
            ? "of your programme’s courses"
            : "courses"}{" "}
          fit there without a clash.
        </p>
        {isEmpty || !plan ? null : (
          <button className="text-link" onClick={() => clear()} type="button">
            Empty the plan
          </button>
        )}
      </div>

      <CourseSheet
        course={openCourse}
        onClose={() => setOpenCourse(null)}
        terms={terms}
      />
      <PlanQuestions terms={terms} />
    </>
  );
}

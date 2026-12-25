"use client";

import "./plan.css";
import { LinkSimpleIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CourseSheet } from "@/components/courses/course-sheet";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { showToast } from "@/components/ui/toast";
import type { ClashIssue } from "@/lib/plan-checks";
import { COMMON_GOALS, type PlanGoals } from "@/lib/plan-goals";
import { encodePlan } from "@/lib/plan-link";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import type { Course, Programme } from "@/types/course";
import { ClashNote } from "./clash-note";
import { land } from "./flight";
import { LargeBoard } from "./large-board";
import { findContinuing, joinWords, type Place } from "./places";
import { PlanNotes, type RemovedCourses } from "./plan-notes";
import { usePlan } from "./plan-provider";
import { PlanQuestions } from "./plan-questions";
import { findArea, PlanSums } from "./plan-sums";
import { TermFigure } from "./term-figure";
import { TermList } from "./term-list";
import { usePlaceCounts } from "./use-plan-places";
import { useHasBoard } from "./use-wide";

const TERM_IN_ADDRESS = /^#term-([789])$/;

/** The term a phone showed last, so that a visit to the course list and back ends where it began. */
let lastTerm: MasterProgramTerm | null = null;

const readTerm = (): MasterProgramTerm | null => {
  const [, number] = TERM_IN_ADDRESS.exec(window.location.hash) ?? [];
  return MASTER_PROGRAM_TERMS.find((term) => `${term}` === number) ?? lastTerm;
};

export function PlanPage({
  goals: allGoals,
  programmes,
  removed,
  terms,
}: {
  goals: Record<string, PlanGoals>;
  programmes: Pick<Programme, "code" | "kind" | "name">[];
  removed: RemovedCourses;
  terms: Record<MasterProgramTerm, string>;
}) {
  const {
    clear,
    courses,
    coursesFailed,
    evaluation,
    issues,
    plan,
    programme,
    retryCourses,
    saved,
    setProgramme,
    termNumber,
    termOf,
    unreadable,
  } = usePlan();
  const counts = usePlaceCounts();
  const router = useRouter();
  const hasBoard = useHasBoard();
  const [openCourse, setOpenCourse] = useState<Course | null>(null);
  const [shownTerm, setShownTerm] = useState<MasterProgramTerm>(7);
  const board = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setShownTerm(readTerm() ?? 7);
  }, []);

  useEffect(() => {
    if (plan && board.current) {
      land(board.current, (id) => termOf(id) !== null);
    }
  }, [plan, termOf]);

  const showTerm = (term: MasterProgramTerm) => {
    board.current?.style.setProperty("--from", term < shownTerm ? "-1" : "1");
    lastTerm = term;
    setShownTerm(term);
  };

  const goToPlace = ({ block, period, term }: Place) => {
    lastTerm = term;
    router.push(`/?term=${term}&period=${period}&block=${block}&fits=1`);
  };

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
        showToast("Link copied. It holds the whole plan.");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        showToast(url, { duration: 20_000 });
      }
    }
  };

  const goals = (programme && allGoals[programme]) || COMMON_GOALS;
  const isEmpty = plan !== null && evaluation.totalCourses === 0;
  const clashes = issues.filter(
    (issue): issue is ClashIssue => issue.type === "clash"
  );
  const isReached =
    evaluation.totalCredits >= goals.total &&
    evaluation.advancedCredits >=
      (goals.advanced ?? Number.POSITIVE_INFINITY) &&
    (findArea(evaluation, goals)?.credits ?? 0) >= goals.area;

  return (
    <div className="plan">
      <div className="wrap plan-head">
        <div className="plan-title">
          <h1>My plan</h1>
          {plan && !isEmpty ? (
            <Button onClick={share} quiet={!hasBoard}>
              <LinkSimpleIcon aria-hidden="true" size={20} weight="bold" />
              Share by link
            </Button>
          ) : null}
        </div>
        {plan ? <PlanSums evaluation={evaluation} goals={goals} /> : null}
        {isEmpty ? (
          <p className="plan-lead">
            Nothing here yet.{" "}
            {hasBoard
              ? "Each number is how many courses fit in that place"
              : "The numbers are the timetable blocks that are open"}
            : press one to see {hasBoard ? "them" : "what fits there"}.
          </p>
        ) : null}
        {isReached ? (
          <p className="plan-lead">
            All three sums are reached. Your programme’s own rules still apply.
          </p>
        ) : null}
      </div>

      <div className="wrap">
        {saved ? null : (
          <p className="notice">
            This browser doesn’t let the page save. Copy the link to keep the
            plan.
          </p>
        )}
        {unreadable ? (
          <p className="notice">
            Something in your saved plan couldn’t be read, and isn’t shown here.
            This browser keeps a copy of all of it.
          </p>
        ) : null}
        {coursesFailed ? (
          <p className="notice">
            The course list didn’t load. Your plan is here as you saved it, but
            not what fits.{" "}
            <button className="text-link" onClick={retryCourses} type="button">
              Try again
            </button>
          </p>
        ) : null}
        <PlanNotes removed={removed} />
      </div>

      <noscript>
        <p className="wrap notice">
          Your plan is saved in this browser and needs JavaScript to be shown.
        </p>
      </noscript>

      {hasBoard ? null : (
        <div className="term-tabs-track">
          <div className="wrap term-tabs">
            {MASTER_PROGRAM_TERMS.map((term) => (
              <button
                aria-pressed={term === shownTerm}
                key={term}
                onClick={() => showTerm(term)}
                type="button"
              >
                <TermFigure courses={plan?.terms[term] ?? []} term={term} />
                <span>
                  <b>Term {termNumber(term)}</b>
                  {clashes.some((clash) => clash.term === term) ? (
                    <span className="mark">Clash</span>
                  ) : (
                    <span>
                      {evaluation.termEvaluations.find(
                        (value) => value.term === term
                      )?.totalCredits ?? 0}{" "}
                      hp
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="wrap plan-terms" ref={board}>
        {MASTER_PROGRAM_TERMS.map((term) => {
          const inTerm = plan?.terms[term] ?? [];
          const here = clashes.filter((clash) => clash.term === term);
          const shared = {
            continuing: findContinuing(
              plan && term > 7
                ? plan.terms[(term - 1) as MasterProgramTerm]
                : [],
              term
            ),
            counts,
            courses: inTerm,
            onCourse: setOpenCourse,
            onPlace: goToPlace,
            term,
          };
          return (
            <section
              aria-labelledby={`term-${term}`}
              className="plan-term"
              data-shown={term === shownTerm ? "" : undefined}
              key={term}
            >
              <div className="plan-term-head">
                <h2 className="max-[44rem]:sr-only" id={`term-${term}`}>
                  Term {termNumber(term)}
                </h2>
                <p>{terms[term]}</p>
                <p className="plan-term-credits">
                  {evaluation.termEvaluations.find(
                    (value) => value.term === term
                  )?.totalCredits ?? 0}{" "}
                  hp
                </p>
              </div>
              {hasBoard ? (
                <>
                  <div className="plan-term-notes">
                    {here.map((issue) => (
                      <ClashNote issue={issue} key={issue.courseIds.join()} />
                    ))}
                  </div>
                  {plan ? <LargeBoard {...shared} /> : null}
                </>
              ) : null}
              {!hasBoard && plan ? (
                <TermList clashes={here} {...shared} />
              ) : null}
            </section>
          );
        })}
      </div>

      {plan ? (
        <div className="wrap plan-foot">
          <div>
            <p className="plan-key">
              <i data-kind="solid" /> avancerad nivå <i data-kind="open" />{" "}
              grundnivå
            </p>
            <p>
              {hasBoard
                ? `The number in an open place is how many ${programme ? "of your programme’s courses" : "courses"} fit there without a clash.`
                : "An open number is a timetable block with no course. Press it to see what fits."}
            </p>
            {evaluation.uncountedCourses.length > 0 ? (
              <p>
                {joinWords(evaluation.uncountedCourses)}{" "}
                {evaluation.uncountedCourses.length === 1
                  ? "is voluntary, so it doesn’t"
                  : "are voluntary, so they don’t"}{" "}
                count in the degree or in these sums.
              </p>
            ) : null}
          </div>
          {isEmpty ? null : (
            <button className="text-link" onClick={() => clear()} type="button">
              Empty the plan
            </button>
          )}
        </div>
      ) : null}

      <section className="wrap plan-programme">
        <Select
          any="No programme chosen"
          label="Your programme"
          onChange={setProgramme}
          options={programmes.map(({ code, kind, name }) => ({
            group: kind === "master" ? "Master’s" : "Civilingenjör",
            label: name,
            value: code,
          }))}
          value={programme}
        />
      </section>

      <CourseSheet
        course={openCourse}
        onClose={() => setOpenCourse(null)}
        terms={terms}
      />
      <PlanQuestions terms={terms} />
    </div>
  );
}

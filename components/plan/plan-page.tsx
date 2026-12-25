"use client";

import "./plan.css";
import { LinkSimpleIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { AccountState } from "@/components/account/account-state";
import { CourseSheet } from "@/components/courses/course-sheet";
import type { ProgrammeOption } from "@/components/courses/programme-choice";
import { MyProgrammeRules } from "@/components/rules/my-programme-rules";
import { PlanPaper } from "@/components/shared-plan/plan-paper";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { showToast } from "@/components/ui/toast";
import { COMMON_GOALS, type PlanGoals } from "@/lib/plan-goals";
import { codesOf, encodePlan } from "@/lib/plan-link";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import type { Course } from "@/types/course";
import type { StudentProfile } from "@/types/profile";
import { isOlder } from "./expected-courses";
import { land } from "./flight";
import { KeptRoom } from "./kept-room";
import { PlanFoot } from "./plan-foot";
import { PlanNotes, type RemovedCourses } from "./plan-notes";
import { PlanNotices } from "./plan-notices";
import { useCourses } from "./plan-provider";
import { PlanQuestions } from "./plan-questions";
import { hasReached, PlanSums } from "./plan-sums";
import { PlanTerm } from "./plan-term";
import { TermTabs } from "./term-tabs";
import { useArrowKeys } from "./use-arrow-keys";
import { useKeptFocus } from "./use-kept-focus";
import { useRoomForMessage } from "./use-room-for-message";
import { useHasBoard } from "./use-wide";

const TERM_IN_ADDRESS = /^#term-([789])$/;

/** The term a phone showed last, so that a visit to the course list and back ends where it began. */
let lastTerm: MasterProgramTerm = 7;

const pathOf = (plan: StudentProfile, programme: string | null) =>
  `/profile/${encodePlan(codesOf(plan.terms), programme)}`;

async function share(path: string) {
  const url = `${window.location.origin}${path}`;
  try {
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ title: "My plan", url });
    } else {
      await navigator.clipboard.writeText(url);
      showToast("Link copied. It holds the whole plan.");
    }
  } catch (error) {
    // Closing the phone's own share sheet is not a fault.
    if (!(error instanceof DOMException && error.name === "AbortError")) {
      showToast(url);
    }
  }
}

export function PlanPage({
  goals: allGoals,
  programmes,
  readOn,
  removed,
  terms,
}: {
  goals: Record<string, PlanGoals>;
  programmes: ProgrammeOption[];
  /** The day the courses were read from the university. */
  readOn: string;
  removed: RemovedCourses;
  terms: Record<MasterProgramTerm, string>;
}) {
  const {
    courses,
    coursesFailed,
    evaluation,
    plan,
    programme,
    setProgramme,
    termOf,
    undo,
  } = useCourses();
  const hasBoard = useHasBoard();
  const [openCourse, setOpenCourse] = useState<Course | null>(null);
  const [shownTerm, setShownTerm] = useState<MasterProgramTerm>(7);
  const board = useRef<HTMLDivElement>(null);
  useKeptFocus(board, plan, openCourse !== null);
  // On a phone the message takes the place of the terms' tabs.
  useRoomForMessage(plan, hasBoard && undo !== null);
  // The ways out of a clash are no places in the plan: each keeps its own stop.
  useArrowKeys(
    board,
    hasBoard
      ? ".board button"
      : "[data-shown] .piece, [data-shown] .period-open button"
  );

  useEffect(() => {
    const [, number] = TERM_IN_ADDRESS.exec(window.location.hash) ?? [];
    lastTerm =
      MASTER_PROGRAM_TERMS.find((term) => `${term}` === number) ?? lastTerm;
    setShownTerm(lastTerm);
  }, []);

  useEffect(() => {
    if (plan && board.current) {
      land(board.current, (id) => termOf(id) !== null);
    }
  }, [plan, termOf]);

  const showTerm = (term: MasterProgramTerm) => {
    const element = board.current;
    element?.style.setProperty("--from", term < shownTerm ? "-1" : "1");
    // Far down in one term, the next one starts at its top.
    if (element && element.getBoundingClientRect().top < 0) {
      element.scrollIntoView({ behavior: "instant" });
    }
    lastTerm = term;
    setShownTerm(term);
  };

  const goals = (programme && allGoals[programme]) || COMMON_GOALS;
  const isEmpty = evaluation.totalCourses === 0;
  const isRedrawn = plan && !(courses || coursesFailed) && isOlder(plan);

  const programmeField = (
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
  );

  return (
    <div
      className="plan"
      data-redrawn={isRedrawn ? "" : undefined}
      data-waiting={plan ? undefined : ""}
    >
      <div className="wrap plan-head">
        <div className="plan-title">
          <h1>My plan</h1>
          {/* The programme decides every number, so an empty plan begins with it. There is nothing to share yet. */}
          {isEmpty ? (
            programmeField
          ) : (
            <Button
              onClick={() => plan && share(pathOf(plan, programme))}
              quiet={!hasBoard}
            >
              <LinkSimpleIcon aria-hidden="true" size={20} weight="bold" />
              Share by link
            </Button>
          )}
        </div>
        <PlanSums evaluation={evaluation} goals={goals} />
        <p className="plan-reading">Reading your plan</p>
        {hasReached(evaluation, goals) ? (
          <p className="plan-lead">
            All three sums are reached. Your programme’s own rules still apply.
          </p>
        ) : null}
      </div>

      <div className="wrap">
        <AccountState />
        <PlanNotices />
        <KeptRoom>
          <PlanNotes removed={removed} />
        </KeptRoom>
      </div>
      <noscript>
        <p className="wrap notice">
          Your plan is saved in this browser and needs JavaScript to be shown.
        </p>
      </noscript>

      <TermTabs onChoose={showTerm} shown={shownTerm} />
      <div className="wrap plan-terms" ref={board} tabIndex={-1}>
        {MASTER_PROGRAM_TERMS.map((term) => (
          <PlanTerm
            isShown={term === shownTerm}
            key={term}
            onCourse={setOpenCourse}
            season={terms[term]}
            term={term}
          />
        ))}
      </div>

      <PlanFoot goals={goals} hasBoard={hasBoard}>
        {isEmpty ? null : programmeField}
      </PlanFoot>

      <div className="wrap">
        <MyProgrammeRules />
      </div>

      <CourseSheet
        course={openCourse}
        onClose={() => setOpenCourse(null)}
        programmes={programmes}
        terms={terms}
      />
      <PlanQuestions terms={terms} />
      {plan && !isEmpty ? (
        <PlanPaper
          address={`${window.location.host}${pathOf(plan, programme)}`}
          programme={programmes.find(({ code }) => code === programme) ?? null}
          readOn={readOn}
          terms={plan.terms}
        />
      ) : null}
    </div>
  );
}

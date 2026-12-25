"use client";

import "./plan.css";
import { LinkSimpleIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { CourseSheet } from "@/components/courses/course-sheet";
import type { ProgrammeOption } from "@/components/courses/programme-choice";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { showToast } from "@/components/ui/toast";
import { COMMON_GOALS, type PlanGoals } from "@/lib/plan-goals";
import { encodePlan } from "@/lib/plan-link";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import type { Course } from "@/types/course";
import type { StudentProfile } from "@/types/profile";
import { land } from "./flight";
import { PlanFoot } from "./plan-foot";
import { PlanNotes, type RemovedCourses } from "./plan-notes";
import { PlanNotices } from "./plan-notices";
import { usePlan } from "./plan-provider";
import { PlanQuestions } from "./plan-questions";
import { hasReached, PlanSums } from "./plan-sums";
import { PlanTerm } from "./plan-term";
import { TermTabs } from "./term-tabs";
import { useHasBoard } from "./use-wide";

const TERM_IN_ADDRESS = /^#term-([789])$/;

/** The term a phone showed last, so that a visit to the course list and back ends where it began. */
let lastTerm: MasterProgramTerm = 7;

async function share(plan: StudentProfile) {
  const ids = (term: MasterProgramTerm) => plan.terms[term].map(({ id }) => id);
  const url = `${window.location.origin}/profile/${encodePlan({ 7: ids(7), 8: ids(8), 9: ids(9) })}`;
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
  removed,
  terms,
}: {
  goals: Record<string, PlanGoals>;
  programmes: ProgrammeOption[];
  removed: RemovedCourses;
  terms: Record<MasterProgramTerm, string>;
}) {
  const { evaluation, plan, programme, setProgramme, termOf } = usePlan();
  const hasBoard = useHasBoard();
  const [openCourse, setOpenCourse] = useState<Course | null>(null);
  const [shownTerm, setShownTerm] = useState<MasterProgramTerm>(7);
  const board = useRef<HTMLDivElement>(null);
  const hasPlan = useRef(false);

  useEffect(() => {
    const [, number] = TERM_IN_ADDRESS.exec(window.location.hash) ?? [];
    lastTerm =
      MASTER_PROGRAM_TERMS.find((term) => `${term}` === number) ?? lastTerm;
    setShownTerm(lastTerm);
  }, []);

  useEffect(() => {
    if (plan && board.current) {
      land(board.current, (id) => termOf(id) !== null);
      // The button that was pressed can have gone with its course: the keyboard goes on from the terms.
      if (document.activeElement === document.body && hasPlan.current) {
        board.current.focus({ preventScroll: true });
      }
      hasPlan.current = true;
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
  const isEmpty = plan !== null && evaluation.totalCourses === 0;

  return (
    <div className="plan">
      <div className="wrap plan-head">
        <div className="plan-title">
          <h1>My plan</h1>
          {plan && !isEmpty ? (
            <Button onClick={() => share(plan)} quiet={!hasBoard}>
              <LinkSimpleIcon aria-hidden="true" size={20} weight="bold" />
              Share by link
            </Button>
          ) : null}
        </div>
        {plan ? <PlanSums evaluation={evaluation} goals={goals} /> : null}
        {isEmpty ? (
          <p className="plan-lead">
            {hasBoard
              ? "Nothing here yet. Each number is how many courses fit in that place: press one to see them."
              : "Nothing here yet. The numbers are the timetable blocks that are open: press one to see what fits there."}
          </p>
        ) : null}
        {hasReached(evaluation, goals) ? (
          <p className="plan-lead">
            All three sums are reached. Your programme’s own rules still apply.
          </p>
        ) : null}
      </div>

      <div className="wrap">
        <PlanNotices />
        <PlanNotes removed={removed} />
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

      {plan ? (
        <PlanFoot goals={goals} hasBoard={hasBoard}>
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
        </PlanFoot>
      ) : null}

      <CourseSheet
        course={openCourse}
        onClose={() => setOpenCourse(null)}
        programmes={programmes}
        terms={terms}
      />
      <PlanQuestions terms={terms} />
    </div>
  );
}

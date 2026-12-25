"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { usePlan } from "@/components/plan/plan-provider";
import { EARLY_COURSES } from "@/lib/plan-goals";
import {
  MASTER_PROGRAM_MIN_ADVANCED_CREDITS,
  MASTER_PROGRAM_TARGET_CREDITS,
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import { termNumber } from "@/lib/term-names";
import { STUDY_BLOCKS, STUDY_PERIODS } from "@/lib/term-plan-schedule";
import type { Course, Programme } from "@/types/course";
import { land } from "./flight";
import { layoutTerm, type Place } from "./places";
import { PlanFigure } from "./plan-figure";
import { TermBoard } from "./term-board";
import { useArrowKeys } from "./use-arrow-keys";
import "./plan.css";
import "./plan-strip.css";

const NOTHING: Record<MasterProgramTerm, Course[]> = { 7: [], 8: [], 9: [] };

/** How far the page scrolls before only the row at the top is left, in pixels. */
const findTravel = () =>
  document.querySelector<HTMLElement>(".strip-end")?.offsetTop ?? 0;

/** A course without a timetable block has no place to stand in, so it is counted beside the sum. */
const withoutBlock = (courses: Course[], term: MasterProgramTerm) => {
  const { length } = layoutTerm(courses, term).unplaced;
  return length > 0 ? `, ${length} with no set block` : "";
};

const isCalm = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Brings the head of the list (`#courses`) to just under the row at the top. `atOnce` skips the movement. */
export function showList(atOnce = false) {
  const strip = document.querySelector<HTMLElement>(".strip");
  const list = document.getElementById("courses");
  if (strip && list) {
    window.scrollBy({
      behavior: atOnce || isCalm() ? "instant" : "smooth",
      top: list.getBoundingClientRect().top - strip.offsetHeight + findTravel(),
    });
  }
}

/**
 * Everything above the course list: the headline, the plan, and the row that stays at the top while the list scrolls.
 * On a computer the plan draws together with the scroll, and opens again on the way back. CSS does it with a scroll
 * timeline; the first effect only stands in where that is missing. On a phone the plan scrolls away with the page.
 */
export function PlanStrip({
  children,
  counts,
  onCourse,
  onPlace,
  programme,
  selected,
  terms,
}: {
  /** The search field (`id="search"`) and what stands beside it. */
  children: ReactNode;
  counts: ReadonlyMap<string, number> | null;
  onCourse: (course: Course) => void;
  onPlace: (place: Place) => void;
  /** The student's own: a master's programme has its own term numbers, and no known sums to reach. */
  programme: Pick<Programme, "code" | "kind"> | undefined;
  selected: Place | null;
  terms: Record<MasterProgramTerm, string>;
}) {
  const { evaluation, plan, termOf } = usePlan();
  const kind = programme?.kind;
  const neededAdvanced =
    MASTER_PROGRAM_MIN_ADVANCED_CREDITS -
    (EARLY_COURSES[programme?.code ?? ""]?.credits ?? 0);
  const [isShut, setIsShut] = useState(false);
  const [isTight, setIsTight] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLSpanElement>(null);
  const late = useRef<HTMLSpanElement>(null);
  const strip = useRef<HTMLElement>(null);
  const boards = useRef<HTMLDivElement>(null);
  const goesToPlan = useRef(false);
  useArrowKeys(boards);

  useEffect(() => {
    if (CSS.supports("animation-timeline: view()")) {
      return;
    }
    const follow = () => {
      const top = track.current?.getBoundingClientRect().top ?? 0;
      const progress = Math.min(1, Math.max(0, -top / findTravel()));
      strip.current?.style.setProperty("--p", `${progress}`);
    };
    follow();
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", follow);
    };
  }, []);

  useEffect(() => {
    // Shut a few pixels early: a scroll that stops at the list ends on the very line, and may stop a fraction before it.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { boundingClientRect, isIntersecting, target } of entries) {
          const isPast = !isIntersecting && boundingClientRect.top < 8;
          (target === end.current ? setIsShut : setIsTight)(isPast);
        }
      },
      { rootMargin: "-4px 0px 0px" }
    );
    for (const { current } of [end, late]) {
      if (current) {
        observer.observe(current);
      }
    }
    return () => observer.disconnect();
  }, []);

  // On a phone the keyboard takes half the window: the field goes to the top, and the list starts right under it.
  useEffect(() => {
    const row = strip.current;
    const makeRoom = (event: FocusEvent) => {
      const isField = (event.target as HTMLElement).id === "search";
      if (
        isField &&
        window.innerWidth < 1024 &&
        row?.dataset.shut === undefined
      ) {
        showList(true);
      }
    };
    row?.addEventListener("focusin", makeRoom);
    return () => row?.removeEventListener("focusin", makeRoom);
  }, []);

  // Whoever pressed the small plan stands in the large one when it is open.
  useEffect(() => {
    if (!isShut && goesToPlan.current) {
      goesToPlan.current = false;
      boards.current
        ?.querySelector<HTMLElement>('button[tabindex="0"]')
        ?.focus({ preventScroll: true });
    }
  }, [isShut]);

  // The plan is a new object only when a course has been added, moved or removed.
  useEffect(() => {
    if (plan && strip.current) {
      land(strip.current, (id) => termOf(id) !== null);
    }
  }, [plan, termOf]);

  const numbers = MASTER_PROGRAM_TERMS.map((term) => termNumber(term, kind));
  const isMaster = kind === "master";
  const { advancedCredits, termEvaluations, totalCredits } = evaluation;
  const sum = isMaster ? "hp" : `of ${MASTER_PROGRAM_TARGET_CREDITS} hp`;

  return (
    <>
      <a className="skip-link" href="#search">
        Skip to the search
      </a>
      <noscript>
        <p className="wrap">
          Planning needs JavaScript. You can still read about every course.
        </p>
      </noscript>
      <div className="wrap strip-head">
        <h1>
          Choose your courses{" "}
          <span className="light">
            for terms {numbers[0]}, {numbers[1]} and {numbers[2]}
          </span>
        </h1>
      </div>
      <div aria-hidden="true" className="strip-track" ref={track}>
        <span className="strip-end" ref={end} />
        <span className="strip-late" ref={late} />
      </div>
      <section
        aria-label="Your plan"
        className="strip"
        data-shut={isShut ? "" : undefined}
        data-tight={isTight ? "" : undefined}
        ref={strip}
      >
        <div className="strip-panel">
          <Link
            className="wrap strip-small"
            href="/profile/edit"
            inert={isShut}
          >
            <span className="strip-small-sum">
              <b>{totalCredits}</b> {sum}
            </span>
            <PlanFigure terms={plan?.terms ?? NOTHING} />
            <span className="sr-only">Open your plan</span>
          </Link>
          <div className="wrap strip-plan">
            <div className="strip-facts">
              <p className="strip-sum">
                <b>{totalCredits}</b> <span>{sum}</span>
              </p>
              <p className="strip-sum">
                <b>{advancedCredits}</b>{" "}
                <span>
                  hp <span className="whitespace-nowrap">avancerad nivå</span>
                  {isMaster ? null : (
                    <>
                      ,{" "}
                      <span className="whitespace-nowrap">
                        {neededAdvanced} needed
                      </span>
                    </>
                  )}
                </span>
              </p>
            </div>
            <div className="strip-boards" inert={isShut} ref={boards}>
              {MASTER_PROGRAM_TERMS.map((term, index) => (
                <div className="strip-term" key={term}>
                  <p className="strip-label">
                    <b>Term {numbers[index]}</b>
                    <span>{terms[term]}</span>
                    <span className="strip-credits">
                      {termEvaluations.find((value) => value.term === term)
                        ?.totalCredits ?? 0}{" "}
                      hp{withoutBlock(plan?.terms[term] ?? NOTHING[term], term)}
                    </span>
                  </p>
                  <TermBoard
                    counts={counts}
                    courses={plan?.terms[term] ?? []}
                    onCourse={onCourse}
                    onPlace={onPlace}
                    selected={selected}
                    term={term}
                  >
                    <span aria-hidden="true" className="strip-name strip-block">
                      Block
                    </span>
                    {STUDY_PERIODS.map((period) => (
                      <span
                        aria-hidden="true"
                        className="strip-name"
                        key={period}
                        style={{ gridColumn: `p${period}` }}
                      >
                        Period {period}
                      </span>
                    ))}
                    {STUDY_BLOCKS.map((block) => (
                      <span
                        aria-hidden="true"
                        className="strip-block"
                        key={block}
                        style={{ gridRow: `b${block}` }}
                      >
                        {block}
                      </span>
                    ))}
                  </TermBoard>
                </div>
              ))}
            </div>
            <p className="strip-hint">
              Each number is how many courses fit in that period and block.
              Press one to see them.
            </p>
            <button
              className="strip-reopen"
              hidden={!isShut}
              onClick={(event) => {
                // The button goes away on the way up, and a focus that disappears would stop the scroll.
                event.currentTarget.blur();
                goesToPlan.current = true;
                window.scrollTo({
                  behavior: isCalm() ? "instant" : "smooth",
                  top: 0,
                });
              }}
              type="button"
            >
              <span className="sr-only">Show the whole plan</span>
            </button>
          </div>
          <search className="wrap strip-row">
            <Link className="strip-chip" href="/profile/edit" inert={!isShut}>
              <PlanFigure terms={plan?.terms ?? NOTHING} />
              <span>
                <b>{totalCredits}</b>
                {isMaster ? null : (
                  <span className="strip-goal">
                    {" "}
                    of {MASTER_PROGRAM_TARGET_CREDITS}
                  </span>
                )}
                <span
                  className={
                    isMaster ? "" : "max-lg:sr-only @max-[44rem]/page:sr-only"
                  }
                >
                  {" "}
                  hp
                </span>
                <span className="sr-only">, open your plan</span>
              </span>
            </Link>
            {children}
          </search>
        </div>
      </section>
    </>
  );
}

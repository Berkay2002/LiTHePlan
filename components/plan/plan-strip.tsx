"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { usePlan } from "@/components/plan/plan-provider";
import {
  MASTER_PROGRAM_MIN_ADVANCED_CREDITS,
  MASTER_PROGRAM_TARGET_CREDITS,
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import type { Course } from "@/types/course";
import { land } from "./flight";
import type { Place } from "./places";
import { TermBoard } from "./term-board";
import { useIsWide } from "./use-wide";
import "./plan.css";
import "./plan-strip.css";

/** How far the page scrolls while the plan draws together, in pixels. */
export const findTravel = () => {
  const track = document.querySelector(".strip-track");
  return track
    ? Number.parseFloat(getComputedStyle(track, "::before").height)
    : 0;
};

/**
 * The whole plan. It stands open at the top of the page, draws together to a strip as the list scrolls,
 * and opens again on the way back. CSS does it with a scroll timeline; the effect below only stands in where that is missing.
 */
export function PlanStrip({
  children,
  counts,
  onCourse,
  onPlace,
  onTerm,
  selected,
  terms,
}: {
  children: ReactNode;
  counts: ReadonlyMap<string, number> | null;
  onCourse: (course: Course) => void;
  onPlace: (place: Place) => void;
  onTerm: (term: MasterProgramTerm) => void;
  selected: Place | null;
  terms: Record<MasterProgramTerm, string>;
}) {
  const { evaluation, plan, termOf } = usePlan();
  const isWide = useIsWide();
  const track = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLElement>(null);

  useEffect(() => {
    if (CSS.supports("animation-timeline: view()")) {
      return;
    }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const follow = () => {
      const top = track.current?.getBoundingClientRect().top;
      if (top !== undefined && !still.matches) {
        const progress = Math.min(1, Math.max(0, -top / findTravel()));
        strip.current?.style.setProperty("--p", `${progress}`);
      }
    };
    follow();
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", follow);
    };
  }, []);

  // The plan is a new object only when a course has been added, moved or removed.
  useEffect(() => {
    if (plan && strip.current) {
      land(strip.current, (id) => termOf(id) !== null);
    }
  }, [plan, termOf]);

  return (
    <>
      <div aria-hidden="true" className="strip-track" ref={track} />
      <section aria-label="Your plan" className="strip" ref={strip}>
        <div className="strip-panel">
          <div className="wrap strip-plan">
            <p className="strip-facts">
              <span className="strip-sum">
                <b>{evaluation.totalCredits}</b>{" "}
                <span>of {MASTER_PROGRAM_TARGET_CREDITS} hp</span>
              </span>{" "}
              <span className="strip-advanced">
                <b>{evaluation.advancedCredits}</b> of{" "}
                {MASTER_PROGRAM_MIN_ADVANCED_CREDITS} avancerad nivå
              </span>
            </p>
            {MASTER_PROGRAM_TERMS.map((term) => {
              const credits =
                evaluation.termEvaluations.find((value) => value.term === term)
                  ?.totalCredits ?? 0;
              return (
                <div className="strip-term" key={term}>
                  <p className="strip-label">
                    <b>Term {term}</b>
                    <span className="max-lg:hidden">{terms[term]}</span>
                    <span className="strip-credits max-lg:hidden">
                      {credits} hp
                    </span>
                  </p>
                  <TermBoard
                    counts={counts}
                    courses={plan?.terms[term] ?? []}
                    inert={!isWide}
                    onCourse={onCourse}
                    onPlace={onPlace}
                    selected={selected}
                    term={term}
                  />
                  <button
                    aria-label={`Open term ${term}, ${credits} hp`}
                    className="strip-open lg:hidden"
                    onClick={() => onTerm(term)}
                    type="button"
                  />
                </div>
              );
            })}
          </div>
          {children}
        </div>
      </section>
    </>
  );
}

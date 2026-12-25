"use client";

import { useRouter } from "next/navigation";
import type { ClashIssue } from "@/lib/plan-checks";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import { creditsIn } from "@/lib/profile-evaluation";
import type { Course } from "@/types/course";
import { ClashNote } from "./clash-note";
import { KeptRoom } from "./kept-room";
import { LargeBoard } from "./large-board";
import { findContinuing, type Place } from "./places";
import { usePlan } from "./plan-provider";
import { TermList } from "./term-list";
import { usePlaceCounts } from "./use-plan-places";
import { useHasBoard } from "./use-wide";

/** One term: a list on a phone, a board of 2 periods x 4 blocks where there is room. */
export function PlanTerm({
  isShown,
  onCourse,
  season,
  term,
}: {
  /** On a phone, the only one that is seen. */
  isShown: boolean;
  onCourse: (course: Course) => void;
  /** "Autumn 2027" */
  season: string;
  term: MasterProgramTerm;
}) {
  const { evaluation, issues, plan, termNumber } = usePlan();
  const counts = usePlaceCounts();
  const hasBoard = useHasBoard();
  const router = useRouter();

  const clashes = issues.filter(
    (issue): issue is ClashIssue =>
      issue.type === "clash" && issue.term === term
  );
  const before =
    plan && term > 7 ? plan.terms[(term - 1) as MasterProgramTerm] : [];
  const shared = {
    continuing: findContinuing(before, term),
    counts,
    courses: plan?.terms[term] ?? [],
    onCourse,
    onPlace: ({ block, period }: Place) =>
      router.push(
        `/courses?term=${term}&period=${period}&block=${block}&fits=1`
      ),
    term,
  };

  return (
    <section
      aria-labelledby={`term-${term}`}
      className="plan-term"
      data-shown={isShown ? "" : undefined}
    >
      <div
        className="plan-term-head"
        data-clash={clashes.length > 0 ? "" : undefined}
      >
        <h2 id={`term-${term}`}>Term {termNumber(term)}</h2>
        <p>{season}</p>
        <p className="plan-term-credits">{creditsIn(evaluation, term)} hp</p>
      </div>
      {hasBoard ? (
        <>
          <KeptRoom className="plan-term-notes">
            {clashes.map((issue) => (
              <ClashNote issue={issue} key={issue.courseIds.join()} />
            ))}
          </KeptRoom>
          <LargeBoard {...shared} />
        </>
      ) : (
        <TermList clashes={clashes} {...shared} />
      )}
    </section>
  );
}

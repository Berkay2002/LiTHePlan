"use client";

import { type ClashIssue, findWaysOut } from "@/lib/plan-checks";
import { describePlaces, describeTime, joinWords } from "./places";
import { usePlan } from "./plan-provider";

/** Says which courses want the same time, and offers every move that solves it. */
export function ClashNote({ issue }: { issue: ClashIssue }) {
  const { courses, move, plan, termNumber } = usePlan();
  if (!plan) {
    return null;
  }
  // Without the course list nobody knows which other times the student's programme has.
  const ways = courses && findWaysOut(plan, issue, courses);
  const same = issue.courseIds.length > 2 ? "all" : "both";
  return (
    <div className="clash-note">
      <p>
        <b>Clash.</b> {joinWords(issue.courseIds)} {same} use{" "}
        {describePlaces(issue.places)}.
        {ways?.length === 0 ? " No other time for them is free." : null}
      </p>
      {ways?.map(({ course, term }) => (
        <button
          className="text-link"
          key={course.id}
          onClick={() => move(course.id, term, course)}
          type="button"
        >
          {term === issue.term
            ? `Take ${course.id} in ${describeTime(course, term)}`
            : `Move ${course.id} to term ${termNumber(term)}`}
        </button>
      ))}
    </div>
  );
}

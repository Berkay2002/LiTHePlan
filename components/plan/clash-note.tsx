"use client";

import { type ClashIssue, findWaysOut } from "@/lib/plan-checks";
import { expectCourses } from "./expected-courses";
import { describePlaces, describeTime, joinWords } from "./places";
import { usePlan } from "./plan-provider";

/** Says which courses want the same time, and offers every move that solves it. */
export function ClashNote({ issue }: { issue: ClashIssue }) {
  const { courses, coursesFailed, move, plan, programme, termNumber } =
    usePlan();
  if (!plan) {
    return null;
  }
  // Without the course list nobody knows which other times the student's programme has. Until it comes, only the room is kept.
  const known =
    courses ?? (coursesFailed ? null : expectCourses(plan, programme));
  const ways = known && findWaysOut(plan, issue, known);
  const waiting = courses ? "" : "invisible";
  const same = issue.courseIds.length > 2 ? "all" : "both";
  return (
    <div className="clash-note">
      <p>
        <b>Clash.</b> {joinWords(issue.courseIds)} {same} use{" "}
        {describePlaces(issue.places)}.
        {ways?.length === 0 ? (
          <span className={waiting}> No other time for them is free.</span>
        ) : null}
      </p>
      {ways?.map(({ course, term }) => (
        <button
          className={`text-link ${waiting}`}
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

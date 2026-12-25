"use client";

import {
  type PlanContextValue,
  usePlan,
} from "@/components/plan/plan-provider";
import { CourseFigure } from "@/components/ui/figure";
import { Sheet, useLeavingSheet } from "@/components/ui/sheet";
import { findFits } from "@/lib/plan-checks";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import type { Course } from "@/types/course";
import { describeTime, layoutTerm } from "./places";
import "@/components/courses/courses.css";
import "./plan.css";

/** The places a term's courses use, in the form CourseFigure wants. */
export function takenPlaces(courses: Course[], term: MasterProgramTerm) {
  const { clashes, pieces } = layoutTerm(courses, term);
  return [
    ...pieces.flatMap(({ block, span, startsIn }) =>
      span === 2 ? [`1-${block}`, `2-${block}`] : [`${startsIn}-${block}`]
    ),
    ...clashes.map(({ block, period }) => `${period}-${block}`),
  ].join(" ");
}

function Rival({ course, isNew }: { course: Course; isNew?: boolean }) {
  return (
    <div
      className={`piece piece-${course.level === "grundnivå" ? "open" : "solid"}`}
    >
      <span className="piece-code">{course.id}</span>
      <span className="piece-name">{course.name}</span>
      <span className="piece-note">{isNew ? "New" : "In your plan"}</span>
    </div>
  );
}

/** The two questions that can stand between a course and the plan. */
export function PlanQuestions({
  terms,
}: {
  terms: Record<MasterProgramTerm, string>;
}) {
  return useLeavingSheet(renderQuestion(usePlan(), terms));
}

function renderQuestion(
  { answer, plan, question }: PlanContextValue,
  terms: Record<MasterProgramTerm, string>
) {
  if (!(question && plan)) {
    return null;
  }
  const { course } = question;

  if (question.type === "choose-term") {
    const fits = findFits(plan, course);
    return (
      <Sheet
        description={course.name}
        onClose={answer.cancel}
        open
        title={`Which term for ${course.id}?`}
      >
        <div className="term-options">
          {question.terms.map((term) => {
            const rivals =
              fits.find((fit) => fit.term === term)?.clashesWith ?? [];
            return (
              <button
                className="term-option"
                key={term}
                onClick={() => answer.chooseTerm(term)}
                type="button"
              >
                <CourseFigure
                  course={course}
                  taken={takenPlaces(plan.terms[term], term)}
                  term={term}
                />
                <span>
                  <b>Term {term}</b>
                  <span>{terms[term]}</span>
                  <span className={rivals.length > 0 ? "mark" : undefined}>
                    {rivals.length > 0
                      ? `Clashes with ${rivals.join(" and ")}`
                      : "Fits"}
                  </span>
                </span>
                <span className="sr-only">{describeTime(course, term)}</span>
              </button>
            );
          })}
        </div>
      </Sheet>
    );
  }

  const old = question.excludedBy;
  const names = old.map(({ id }) => id).join(" and ");
  return (
    <Sheet
      description="The university doesn’t let both count in one degree."
      footer={
        <>
          <button className="button" onClick={answer.replace} type="button">
            Take {course.id} instead
          </button>
          <button
            className="button button-quiet"
            onClick={answer.cancel}
            type="button"
          >
            Keep {names}
          </button>
        </>
      }
      onClose={answer.cancel}
      open
      title={`${course.id} or ${names}, not both`}
    >
      <div className="rivals">
        {old.map((value) => (
          <Rival course={value} key={value.id} />
        ))}
        <Rival course={course} isNew />
      </div>
    </Sheet>
  );
}

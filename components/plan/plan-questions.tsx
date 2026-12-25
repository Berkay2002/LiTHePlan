"use client";

import { TermOptions } from "@/components/courses/term-options";
import {
  type PlanContextValue,
  usePlan,
} from "@/components/plan/plan-provider";
import { Sheet, useLeavingSheet } from "@/components/ui/sheet";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import type { Course } from "@/types/course";
import { joinWords, layoutTerm } from "./places";
import "@/components/courses/course-sheet.css";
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

/** The one you have is drawn as in the plan; the new one is only a dashed line until you take it. */
function Rival({ course, isNew }: { course: Course; isNew?: boolean }) {
  const inPlan = course.level === "grundnivå" ? "piece-open" : "piece-solid";
  return (
    <div className={`piece ${isNew ? "piece-new" : inPlan}`}>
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
  { answer, plan, question, termNumber }: PlanContextValue,
  terms: Record<MasterProgramTerm, string>
) {
  if (!(question && plan)) {
    return null;
  }
  const { course } = question;

  if (question.type === "choose-term") {
    return (
      <Sheet
        description={course.name}
        onClose={answer.cancel}
        open
        title={`When will you take ${course.id}?`}
      >
        <TermOptions
          course={course}
          nameTerm={termNumber}
          onChoose={(version, term) => answer.chooseTerm(term, version)}
          plan={plan}
          terms={terms}
        />
      </Sheet>
    );
  }

  const old = question.excludedBy;
  const ids = old.map(({ id }) => id);
  const isPair = ids.length === 1;
  return (
    <Sheet
      description={
        isPair
          ? "The university doesn’t let both count in one degree."
          : "That is the university’s rule for a degree."
      }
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
            Keep {joinWords(ids)}
          </button>
        </>
      }
      onClose={answer.cancel}
      open
      title={
        isPair
          ? `${course.id} or ${ids[0]}, not both`
          : `${course.id} can’t count together with ${joinWords(ids, "or")}`
      }
    >
      <div className="rivals">
        <div>
          {old.map((value) => (
            <Rival course={value} key={value.id} />
          ))}
        </div>
        <Rival course={course} isNew />
      </div>
    </Sheet>
  );
}

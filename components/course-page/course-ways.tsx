"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { capitalise, describeTime } from "@/components/plan/places";
import { usePlan } from "@/components/plan/plan-provider";
import { Button } from "@/components/ui/button";
import { doCoursesConflict } from "@/lib/course-conflict-utils";
import { findFits } from "@/lib/plan-checks";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import {
  getCourseBlocksForPeriod,
  STUDY_PERIODS,
} from "@/lib/term-plan-schedule";
import type { ListedCourse, Offering } from "@/types/course";
import type { StudentProfile } from "@/types/profile";
import { type Rival, TimeBoard } from "./time-board";

// Only when there is something to ask: most visitors never open it
const PlanQuestions = dynamic(() =>
  import("@/components/plan/plan-questions").then((m) => m.PlanQuestions)
);

const rivalsIn = (
  plan: StudentProfile,
  term: MasterProgramTerm,
  id: string
): Rival[] =>
  plan.terms[term]
    .filter((other) => other.id !== id)
    .flatMap((other) =>
      STUDY_PERIODS.flatMap((period) =>
        getCourseBlocksForPeriod(other, period, term).map((block) => ({
          block,
          code: other.id,
          period,
        }))
      )
    );

/** Every term the course is given in, drawn as the time it takes there, with your own plan around it. */
export function CourseWays({
  course,
  isMasterOnly,
  terms,
  ways,
}: {
  course: ListedCourse;
  /** Read only by master's students, whose terms are numbered 1 to 3. */
  isMasterOnly: boolean;
  terms: Record<MasterProgramTerm, string>;
  ways: Offering[];
}) {
  const { plan, question } = usePlan();
  return (
    <>
      <div className="ways" data-count={Math.min(ways.length, 3)}>
        {ways.map((offering) => (
          <Way
            course={course}
            isMasterOnly={isMasterOnly}
            key={JSON.stringify(offering)}
            offering={offering}
            season={terms[offering.term]}
          />
        ))}
      </div>
      {question && plan ? <PlanQuestions terms={terms} /> : null}
    </>
  );
}

function Way({
  course,
  isMasterOnly,
  offering,
  season,
}: {
  course: ListedCourse;
  isMasterOnly: boolean;
  offering: Offering;
  season: string;
}) {
  const { add, move, plan, remove, termOf } = usePlan();
  const { term } = offering;
  const asGiven = { ...course, offerings: [offering] };
  const name = `term ${isMasterOnly ? term - 6 : term}`;
  const inTerm = termOf(course.id);
  const isHere = inTerm === term;

  return (
    <section className="way">
      <h2 className="way-head">
        {capitalise(name)} <span>{season}</span>
      </h2>
      <TimeBoard
        code={course.id}
        credits={course.credits}
        isAdvanced={course.level === "avancerad nivå"}
        isSeated={isHere}
        offering={offering}
        rivals={plan ? rivalsIn(plan, term, course.id) : undefined}
      />
      <div className="way-text">
        <p className="way-time">
          {capitalise(describeTime(asGiven, term))}
          {offering.continues ? ", and on into the next term" : ""}
        </p>
        <Standing course={asGiven} plan={plan} term={term} />
        {isHere ? (
          <Button onClick={() => remove(course.id)} quiet>
            Take out of {name}
          </Button>
        ) : (
          <Button
            onClick={() =>
              inTerm ? move(course.id, term) : add(asGiven, term)
            }
          >
            {inTerm ? "Move" : "Add"} to {name}
          </Button>
        )}
      </div>
    </section>
  );
}

/** How the course stands to the plan in this browser, in one line. */
function Standing({
  course,
  plan,
  term,
}: {
  course: ListedCourse;
  plan: StudentProfile | null;
  term: MasterProgramTerm;
}) {
  const planned = MASTER_PROGRAM_TERMS.flatMap(
    (one) => plan?.terms[one] ?? []
  ).filter(({ id }) => id !== course.id);
  const isHere = plan?.terms[term].some(({ id }) => id === course.id);
  const clashes = plan
    ? (findFits(plan, course).find((fit) => fit.term === term)?.clashesWith ??
      [])
    : [];
  const excluded = planned.filter((other) => doCoursesConflict(course, other));

  if (excluded.length > 0) {
    return (
      <p className="way-standing mark">
        Not together with {excluded.map(({ id }) => id).join(" and ")}, which
        you have
      </p>
    );
  }
  if (clashes.length > 0) {
    return (
      <p className="way-standing mark">Clashes with {clashes.join(" and ")}</p>
    );
  }
  if (isHere) {
    return (
      <p className="way-standing">
        In <Link href="/profile/edit">your plan</Link>
      </p>
    );
  }
  return (
    <p className="way-standing">
      {planned.length > 0
        ? "Fits your plan"
        : "Starts your plan, no account needed"}
    </p>
  );
}

"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { capitalise, describeTime } from "@/components/plan/places";
import { usePlan } from "@/components/plan/plan-provider";
import { Button } from "@/components/ui/button";
import { doCoursesConflict } from "@/lib/course-conflict-utils";
import { timeKey } from "@/lib/course-occasions";
import {
  doubtAbout,
  listWays,
  partInWords,
  type Way,
} from "@/lib/course-page";
import { findOccasions } from "@/lib/plan-checks";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import {
  getCourseBlocksForPeriod,
  STUDY_PERIODS,
} from "@/lib/term-plan-schedule";
import type { Course, ListedCourse } from "@/types/course";
import { type Rival, TimeBoard } from "./time-board";

// Only when there is something to ask: most visitors never open it
const PlanQuestions = dynamic(() =>
  import("@/components/plan/plan-questions").then((m) => m.PlanQuestions)
);

const rivalsIn = (
  courses: Course[],
  term: MasterProgramTerm,
  clashesWith: string[]
): Rival[] =>
  courses.flatMap((other) =>
    STUDY_PERIODS.flatMap((period) =>
      getCourseBlocksForPeriod(other, period, term).map((block) => ({
        block,
        code: other.id,
        isClash: clashesWith.includes(other.id),
        period,
      }))
    )
  );

const EMPTY = "Starts your plan, no account needed";

/** Every term the course is given in, drawn as the time it takes there, with your own plan around it. */
export function CourseWays({
  course,
  masterTerms,
  terms,
}: {
  course: ListedCourse;
  /** Terms the course only has in the plans of master's programmes. */
  masterTerms: MasterProgramTerm[];
  terms: Record<MasterProgramTerm, string>;
}) {
  const { plan, programme, question } = usePlan();
  const ways = listWays(course);
  const isEmpty = !MASTER_PROGRAM_TERMS.some(
    (term) => plan && plan.terms[term].length > 0
  );
  const own = new Set(
    course.inProgrammes
      .filter(({ code }) => code === programme)
      .map(({ ecv }) => partInWords(ecv))
  );
  let yours = ways.length > 1 && isEmpty ? EMPTY : "";
  if (programme && plan) {
    yours =
      own.size > 0
        ? `${[...own].join(" or ")} in your programme`
        : "Not in your programme’s plan";
  }
  return (
    <>
      <div className="ways" data-count={Math.min(ways.length, 3)}>
        {ways.map((way) => (
          <WayToTake
            isForMasters={masterTerms.includes(way.term)}
            isMasterOnly={masterTerms.length === course.term.length}
            isOnly={ways.length === 1}
            key={`${way.term}-${JSON.stringify(way.offering)}`}
            season={terms[way.term]}
            way={way}
          />
        ))}
      </div>
      <p className="ways-yours">{yours}</p>
      {question && plan ? <PlanQuestions terms={terms} /> : null}
    </>
  );
}

function WayToTake({
  isForMasters,
  isMasterOnly,
  isOnly,
  season,
  way: { course, offering, term },
}: {
  isForMasters: boolean;
  isMasterOnly: boolean;
  isOnly: boolean;
  season: string;
  way: Way<ListedCourse>;
}) {
  const { add, move, plan, programme, remove, termNumber, termOf } = usePlan();
  const number = isMasterOnly && !programme ? term - 6 : termNumber(term);
  const inTerm = termOf(course.id);
  const planned = plan?.terms[term].find(({ id }) => id === course.id);
  const isHere =
    planned !== undefined && timeKey(planned, term) === timeKey(course, term);
  const doubt = doubtAbout(course.id, term);
  const clashes =
    (plan &&
      findOccasions(plan, course, term).find(
        (one) => timeKey(one.course, term) === timeKey(course, term)
      )?.clashesWith) ||
    [];
  const others = plan?.terms[term].filter(({ id }) => id !== course.id) ?? [];

  return (
    <section className="way">
      <div className="way-figure">
        <h2 className="way-head">
          Term {number} <span>{season}</span>
        </h2>
        <TimeBoard
          code={course.id}
          credits={course.credits}
          isAdvanced={course.level === "avancerad nivå"}
          isSeated={isHere}
          offering={offering}
          rivals={rivalsIn(others, term, clashes)}
        />
      </div>
      <div className="way-text">
        <p className={isOnly ? "sr-only" : "way-time"}>
          {capitalise(describeTime(course, term))}
        </p>
        {offering.continues ? <p>Goes on into the next term</p> : null}
        {isForMasters && !isMasterOnly ? (
          <p>Only in the plans of master’s programmes</p>
        ) : null}
        {doubt ? <p>{doubt}</p> : null}
        <Standing
          clashes={clashes}
          course={course}
          isHere={isHere}
          isOnly={isOnly}
        />
        {isHere ? (
          <Button onClick={() => remove(course.id)} quiet>
            Take out of term {number}
          </Button>
        ) : (
          <Button
            onClick={() =>
              inTerm
                ? move(course.id, term, course)
                : add(course, term, true)
            }
            quiet={!isOnly}
          >
            {inTerm ? "Move" : "Add"} to term {number}
          </Button>
        )}
      </div>
    </section>
  );
}

/** How the course stands to the plan in this browser, in one line. */
function Standing({
  clashes,
  course,
  isHere,
  isOnly,
}: {
  clashes: string[];
  course: ListedCourse;
  isHere: boolean;
  isOnly: boolean;
}) {
  const { plan } = usePlan();
  const planned = MASTER_PROGRAM_TERMS.flatMap(
    (one) => plan?.terms[one] ?? []
  ).filter(({ id }) => id !== course.id);
  const excluded = planned.filter((other) => doCoursesConflict(course, other));

  if (excluded.length > 0) {
    return (
      <p className="way-standing">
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
  if (planned.length > 0) {
    return <p className="way-standing">Fits your plan</p>;
  }
  return <p className="way-standing">{isOnly ? EMPTY : ""}</p>;
}

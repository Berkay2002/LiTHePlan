"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { capitalise, describeTime, joinWords } from "@/components/plan/places";
import { useFreshPlan, usePlan } from "@/components/plan/plan-provider";
import { Button } from "@/components/ui/button";
import { keepQuiet, showToast } from "@/components/ui/toast";
import {
  countAfter,
  endOf,
  type LaterCourse,
  sayBuilding,
} from "@/lib/course-after";
import { doCoursesConflict } from "@/lib/course-conflict-utils";
import { timeKey } from "@/lib/course-occasions";
import {
  doubtAbout,
  listWays,
  PART_ORDER,
  partInWords,
  type Way,
} from "@/lib/course-page";
import { findClashesWith } from "@/lib/plan-checks";
import { findRoom } from "@/lib/plan-with";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import { offeringsFor } from "@/lib/programme-offerings";
import {
  getCourseBlocksForPeriod,
  STUDY_PERIODS,
} from "@/lib/term-plan-schedule";
import type { Course, ListedCourse } from "@/types/course";
import { EarlyPress } from "./early-press";
import { type Rival, TimeBoard } from "./time-board";

// Only when there is something to ask: most visitors never open it
/** Its code never came, so nobody can answer: the course isn't added, and the page says why. */
function LostQuestion() {
  const { cancel } = usePlan().answer;
  useEffect(() => {
    showToast(
      "The course wasn’t added: a part of the page didn’t load. Load the page again, then try once more.",
      { isAlwaysSeen: true }
    );
    cancel();
  }, [cancel]);
  return null;
}

// `loading` gives it its own boundary: without one, nothing on the page can change while it is on its way.
const PlanQuestions = dynamic(
  () =>
    import("@/components/plan/plan-questions").then(
      (m) => m.PlanQuestions,
      () => LostQuestion
    ),
  { loading: () => null }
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

/** "compulsory in Secure Systems", "elective": what the plan of the visitor's programme says. */
const sayPart = (
  ecv: string,
  places: ListedCourse["inProgrammes"],
  names: Record<string, string>
) => {
  const words = partInWords(ecv);
  const part = words[0].toLowerCase() + words.slice(1);
  const inThese = [
    ...new Set(
      places.map(({ specialisation }) => names[`${specialisation}`] ?? "")
    ),
  ];
  if (inThese.includes("")) {
    return `${part} in your programme`;
  }
  // Elective in some specialisations is said of the rest of the programme
  if (ecv === "E") {
    return part;
  }
  return `${part} in ${inThese.length > 2 ? `${inThese.length} specialisations` : joinWords(inThese)}`;
};

/** Every term the course is given in, drawn as the time it takes there, with your own plan around it. */
export function CourseWays({
  course,
  later,
  masterTerms,
  specialisations,
  terms,
}: {
  course: ListedCourse;
  /** The courses that build on it. */
  later: LaterCourse[];
  /** Terms the course only has in the plans of master's programmes. */
  masterTerms: MasterProgramTerm[];
  /** The names of those that have the course, by code. */
  specialisations: Record<string, string>;
  terms: Record<MasterProgramTerm, string>;
}) {
  const { plan, programme, question, termOf } = useFreshPlan();
  const buttons = useRef<HTMLDivElement>(null);
  const isReady = plan !== null;
  const isPlanned = termOf(course.id) !== null;
  useEffect(() => {
    if (!(isReady && buttons.current)) {
      return;
    }
    // The buttons work from here on; see `EarlyPress`
    buttons.current.onclick = null;
    const early =
      buttons.current.querySelector<HTMLButtonElement>("[aria-busy]");
    early?.removeAttribute("aria-busy");
    // It said "Add". With the course in the plan it now says "Move" or "Remove", which nobody has asked for
    if (!isPlanned) {
      early?.click();
    }
  }, [isReady, isPlanned]);
  const ways = listWays(course);
  const isEmpty =
    plan !== null &&
    MASTER_PROGRAM_TERMS.every((term) => plan.terms[term].length === 0);
  const own = PART_ORDER.flatMap((ecv) => {
    const places = course.inProgrammes.filter(
      (place) => place.code === programme && place.ecv === ecv
    );
    return places.length > 0 ? [sayPart(ecv, places, specialisations)] : [];
  });
  const isUnstated = course.inProgrammes.some(
    ({ code, ecv }) => code === programme && !ecv
  );
  let yours =
    ways.length > 1 && isEmpty
      ? "Adding it to a term starts your plan, no account needed"
      : "";
  if (programme && plan) {
    yours =
      own.length > 0
        ? `${capitalise(own.join(", otherwise "))}`
        : "Not in your programme’s plan";
    if (isUnstated) {
      yours =
        "In your programme’s plan, which doesn’t say whether it is compulsory";
    }
  }
  const ownTerms = new Set(
    offeringsFor(course, programme).map(({ term }) => term)
  );
  // The place only where the course isn't always given in the same one
  const whenAndWhere = ({ offering: { campus }, term }: Way) =>
    course.offerings.some((one) => one.campus !== campus)
      ? `${terms[term]}, ${campus}`
      : terms[term];
  const isForYou = ({ offering, term }: Way) =>
    ownTerms.has(term) &&
    (!(programme && offering.programmes) ||
      offering.programmes.includes(programme));
  const noteOn = (way: Way) => {
    const { term } = way;
    if (programme) {
      return isForYou(way) ? "" : "Not at this time for your programme";
    }
    return masterTerms.includes(term) && masterTerms.length < course.term.length
      ? "Only in the plans of master’s programmes"
      : "";
  };
  const suited = ways.filter(isForYou);
  const laterAfter = ways.map(({ offering }) =>
    countAfter(later, endOf(offering))
  );
  // Only where the choice of term makes a difference
  const isLaterTold = new Set(laterAfter).size > 1;
  return (
    <>
      <p className="ways-yours">{yours}</p>
      <div className="ways" data-count={Math.min(ways.length, 3)} ref={buttons}>
        {ways.map((way, index) => (
          <WayToTake
            after={
              isLaterTold
                ? capitalise(sayBuilding(laterAfter[index], later.length))
                : ""
            }
            isFirst={index === 0}
            isMasterOnly={masterTerms.length === course.term.length}
            isOnly={ways.length === 1}
            isSuited={suited.length === 1 && suited[0] === way}
            isTwice={ways.filter(({ term }) => term === way.term).length > 1}
            key={`${way.term}-${JSON.stringify(way.offering)}`}
            note={noteOn(way)}
            season={whenAndWhere(way)}
            way={way}
          />
        ))}
      </div>
      <EarlyPress />
      {question && plan ? <PlanQuestions terms={terms} /> : null}
    </>
  );
}

function WayToTake({
  after,
  isFirst,
  isMasterOnly,
  isOnly,
  isSuited,
  isTwice,
  note,
  season,
  way: { course, offering, term },
}: {
  /** How many of the courses that build on it come after it here. */
  after: string;
  isFirst: boolean;
  isMasterOnly: boolean;
  isOnly: boolean;
  /** The only way for the visitor's programme, or the only way there is. */
  isSuited: boolean;
  /** Given at another time in the same term too. */
  isTwice: boolean;
  /** What is special about this term, if anything. */
  note: string;
  season: string;
  way: Way<ListedCourse>;
}) {
  const { add, move, plan, programme, remove, termNumber, termOf } = usePlan();
  const number = isMasterOnly && !programme ? term - 6 : termNumber(term);
  const inTerm = termOf(course.id);
  const [isPressed, setIsPressed] = useState(false);
  const planned = plan?.terms[term].find(({ id }) => id === course.id);
  const isHere =
    planned !== undefined && timeKey(planned, term) === timeKey(course, term);
  const doubt = doubtAbout(course.id, term);
  const clashes = plan ? findClashesWith(plan, course, term) : [];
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
          isFlying={isFirst}
          isPressed={isHere && isPressed}
          offering={offering}
          rivals={rivalsIn(others, term, clashes)}
        />
      </div>
      <div className="way-text">
        <p className={isOnly ? "sr-only" : "way-time"}>
          {capitalise(describeTime(course, term))}
        </p>
        {offering.continues ? <p>Goes on into the next term</p> : null}
        {note ? <p>{note}</p> : null}
        {doubt ? <p>{doubt}</p> : null}
        {after ? <p>{after}</p> : null}
        <Standing
          clashes={clashes}
          course={course}
          isHere={isHere}
          isOnly={isOnly}
          term={term}
        />
        {isHere ? (
          <Button
            onClick={() => {
              keepQuiet();
              remove(course.id);
            }}
            quiet
          >
            Remove from term {number}
          </Button>
        ) : (
          <Button
            onClick={() => {
              setIsPressed(true);
              // The button and the drawing say it; a message would only lie over the page
              keepQuiet();
              if (inTerm) {
                move(course.id, term, course);
              } else {
                add(course, term, true);
              }
            }}
            quiet={!isSuited}
            suppressHydrationWarning
          >
            {inTerm ? "Move" : "Add"} to term {number}
            {isTwice ? `, period ${offering.periods[1] ? 1 : 2}` : ""}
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
  term,
}: {
  clashes: string[];
  course: ListedCourse;
  isHere: boolean;
  isOnly: boolean;
  term: MasterProgramTerm;
}) {
  const { courses, move, plan, termNumber } = usePlan();
  const planned = MASTER_PROGRAM_TERMS.flatMap(
    (one) => plan?.terms[one] ?? []
  ).filter(({ id }) => id !== course.id);
  const excluded = planned.filter((other) => doCoursesConflict(course, other));

  if (excluded.length > 0) {
    return (
      <p className="way-standing">
        Not together with {joinWords(excluded.map(({ id }) => id))}, which you
        have
      </p>
    );
  }
  if (clashes.length > 0) {
    const others =
      plan && courses ? findRoom(plan, course, term, clashes, courses) : [];
    return (
      <>
        <p className="way-standing mark">Clashes with {joinWords(clashes)}</p>
        {others.map((way) => (
          <button
            className="text-link"
            key={way.course.id}
            onClick={() => {
              keepQuiet();
              move(way.course.id, way.term, way.course);
            }}
            type="button"
          >
            Move {way.course.id} to term {termNumber(way.term)}
            {way.term === term ? ", at another time" : ""}
          </button>
        ))}
      </>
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
  return (
    <p className="way-standing">
      {isOnly && plan ? "Starts your plan, no account needed" : ""}
    </p>
  );
}

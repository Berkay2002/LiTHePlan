"use client";

import {
  memo,
  startTransition,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePlan } from "@/components/plan/plan-provider";
import { takenPlaces } from "@/components/plan/plan-questions";
import { describePart, findWeightyPart } from "@/lib/course-words";
import { useMaybe } from "@/lib/maybe-list";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import type { ListedCourse } from "@/types/course";
import { CourseRow } from "./course-row";
import type { ProgrammeOption } from "./programme-choice";
import { findRowState } from "./row-state";
import { followRows } from "./row-swipe";

const FIRST = 40;
const MORE = 24;
/** How far ahead of the reader the next rows are made. */
const AHEAD = "2000px";

/** How long the list had grown when it was left, so that coming back to it finds the same place. */
let grownTo = FIRST;

export const CourseList = memo(function List({
  courses,
  isMaybeList = false,
  onOpen,
  onToggle,
  programme,
  showsHours = false,
  specialisation,
  term,
}: {
  courses: ListedCourse[];
  isMaybeList?: boolean;
  onOpen: (course: ListedCourse) => void;
  onToggle?: (course: ListedCourse, row: HTMLElement | null) => void;
  programme: ProgrammeOption | undefined;
  /** The list stands in the order of the scheduled hours, so they are said. */
  showsHours?: boolean;
  specialisation: string | null;
  /** The term the list is about, if it is about one. */
  term: MasterProgramTerm | null;
}) {
  const { issues, plan } = usePlan();
  const maybe = useMaybe();
  const rows = useRef<HTMLUListElement>(null);
  const [shown, setShown] = useState({ count: grownTo, of: courses });
  const end = useRef<HTMLLIElement>(null);

  if (shown.of !== courses) {
    setShown({ count: FIRST, of: courses });
  }

  const { toggle } = maybe;
  const canMark = onToggle !== undefined;
  useEffect(
    () =>
      canMark && rows.current ? followRows(rows.current, toggle) : undefined,
    [canMark, toggle]
  );

  const isMore = shown.count < courses.length;
  useEffect(() => {
    if (!(isMore && end.current)) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          startTransition(() =>
            setShown(({ count, of }) => {
              grownTo = count + MORE;
              return { count: grownTo, of };
            })
          );
        }
      },
      { rootMargin: AHEAD }
    );
    observer.observe(end.current);
    return () => observer.disconnect();
  });

  const taken = useMemo(
    () =>
      Object.fromEntries(
        MASTER_PROGRAM_TERMS.map((value) => [
          value,
          plan ? takenPlaces(plan.terms[value], value) : "",
        ])
      ),
    [plan]
  );

  return (
    <ul className="rows" ref={rows}>
      {courses.slice(0, shown.count).map((course) => {
        const state = findRowState(course, plan, issues, term);
        return (
          <CourseRow
            {...state}
            course={course}
            isMaybe={maybe.has(course.id)}
            isMaybeList={isMaybeList}
            key={course.id}
            kind={programme?.kind}
            onMaybe={maybe.toggle}
            onOpen={onOpen}
            onToggle={onToggle}
            part={findWeightyPart(
              describePart(course, programme, specialisation)
            )}
            programme={programme?.code ?? null}
            showsHours={showsHours}
            taken={
              plan && state.inTerm
                ? takenPlaces(
                    plan.terms[state.inTerm].filter(
                      ({ id }) => id !== course.id
                    ),
                    state.inTerm
                  )
                : taken[state.term]
            }
          />
        );
      })}
      {isMore ? (
        <li
          aria-hidden="true"
          className="rows-end"
          key={shown.count}
          ref={end}
        />
      ) : null}
    </ul>
  );
});

const WAITING_ROWS = 7;

/** The rows' own lines and places at their final size, while the course list is on its way. */
export function WaitingRows() {
  return (
    <div aria-busy="true" className="rows">
      <p className="sr-only">Loading the courses</p>
      {Array.from({ length: WAITING_ROWS }, (_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: seven equal lines that never change place
        <div aria-hidden="true" className="row row-waiting" key={index}>
          <svg aria-hidden="true" className="figure" viewBox="0 0 50 38">
            <path
              className="figure-gap"
              d="M0 0h24v8H0zM26 0h24v8H26zM0 10h24v8H0zM26 10h24v8H26zM0 20h24v8H0zM26 20h24v8H26zM0 30h24v8H0zM26 30h24v8H26z"
            />
          </svg>
        </div>
      ))}
    </div>
  );
}

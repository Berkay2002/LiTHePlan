"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { describeNotGiven } from "@/lib/not-given";
import type { PlanChange } from "@/lib/plan-changes";
import {
  findClashesWith,
  findPlanIssues,
  type PlanIssue,
} from "@/lib/plan-checks";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import { kindOf } from "@/lib/term-names";
import type { ListedCourse, RemovedCourse } from "@/types/course";
import { expectCourses } from "./expected-courses";
import { describeTime } from "./places";
import { usePlan } from "./plan-provider";
import { useIsWide } from "./use-wide";

/** Why a course that was on the site is gone, by code. */
export type RemovedCourses = Record<
  string,
  Pick<RemovedCourse, "reason" | "replacedBy">
>;

interface Note {
  action?: ReactNode;
  /** Known without the course list. */
  isSure?: boolean;
  key: string;
  text: ReactNode;
}

const SHOWN = 2;
const SHOWN_WIDE = 3;
/** The plans still list these in a term their own notes say they aren't given in. Read by hand; the note is shown as it stands. */
const NOTE_SAYS_NOT_GIVEN: Record<string, MasterProgramTerm> = {
  TDEI74: 8,
  TMMS21: 8,
};

const IS_GIVEN = /\bges\b/i;

function TextButton({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button className="text-link" onClick={onClick} type="button">
      {children}
    </button>
  );
}

/** "6 hp, period 1, block 4": only what differs, as it was (`from`) or as it is (`to`). */
const describeSide = (
  { credits, level, term, time }: PlanChange,
  side: "from" | "to"
): string =>
  [
    credits && `${credits[side]} hp`,
    level?.[side],
    time && describeTime(time[side], term),
  ]
    .filter(Boolean)
    .join(", ");

/** What the student has to know about the plan as a whole. Clashes are told where they are, in their own term. */
export function PlanNotes({ removed }: { removed: RemovedCourses }) {
  const current = usePlan();
  const isWide = useIsWide();
  const { acceptChanges, changes, courses, coursesFailed, plan, programme } =
    current;
  if (!plan) {
    return null;
  }
  // Until the course list comes, the notes it will most likely give keep their room, unseen.
  const isWaiting = !(courses || coursesFailed);
  const expected = isWaiting ? expectCourses(plan, programme, removed) : null;
  const planning = expected
    ? {
        ...current,
        courses: expected,
        issues: findPlanIssues(plan, expected),
      }
    : current;
  const notes = [
    ...planning.issues.flatMap((issue) => noteFor(issue, planning, removed)),
    ...findCourseNotes(planning),
  ];
  const shown = isWide ? SHOWN_WIDE : SHOWN;
  const [first, rest] = [notes.slice(0, shown), notes.slice(shown)];
  return (
    <>
      {notes.length > 0 ? (
        <section aria-label="To check" className="plan-notes">
          <NoteList isWaiting={isWaiting} notes={first} />
          {rest.length > 0 ? (
            <details className={isWaiting ? "invisible" : undefined}>
              <summary>
                {rest.length} more {rest.length === 1 ? "thing" : "things"} to
                check
              </summary>
              <NoteList isWaiting={isWaiting} notes={rest} />
            </details>
          ) : null}
        </section>
      ) : null}
      {changes.length > 0 ? (
        <section aria-label="Changed courses" className="plan-notes">
          <h2>Some courses are different from when you saved them</h2>
          <ul>
            {changes.map((change) => (
              <li key={change.courseId}>
                <p>
                  <b>{change.courseId}</b> is now {describeSide(change, "to")}.
                  You saved it as {describeSide(change, "from")}.
                </p>
              </li>
            ))}
          </ul>
          <p>
            The plan below shows how it is now.{" "}
            <TextButton onClick={acceptChanges}>
              Save it as it is now
            </TextButton>
          </p>
        </section>
      ) : null}
    </>
  );
}

function NoteList({ isWaiting, notes }: { isWaiting: boolean; notes: Note[] }) {
  return (
    <ul>
      {notes.map(({ action, isSure, key, text }) => (
        <li
          className={isWaiting && !isSure ? "invisible" : undefined}
          key={key}
        >
          <div>{text}</div>
          {action ? <div className="note-actions">{action}</div> : null}
        </li>
      ))}
    </ul>
  );
}

type Planning = Omit<ReturnType<typeof usePlan>, "courses"> & {
  courses: ReadonlyMap<string, ListedCourse> | null;
};

function noteFor(
  issue: PlanIssue,
  { courses, move, plan, programme, remove, termNumber }: Planning,
  removed: RemovedCourses
): Note[] {
  if (issue.type === "clash" || !plan) {
    return [];
  }
  if (issue.type === "excluded") {
    return [
      {
        action: issue.courseIds.map((id) => (
          <TextButton key={id} onClick={() => remove(id)}>
            Remove {id}
          </TextButton>
        )),
        isSure: true,
        key: issue.courseIds.join(),
        text: (
          <>
            <b>{issue.courseIds.join(" and ")}</b> can’t both count in one
            degree.
          </>
        ),
      },
    ];
  }

  const { courseId, term } = issue;
  if (issue.type === "not-in-catalogue") {
    const gone = removed[courseId];
    const saved = plan.terms[term].find(({ id }) => id === courseId);
    return [
      {
        action: (
          <>
            {gone?.replacedBy ? (
              <Link className="text-link" href={`/course/${gone.replacedBy}`}>
                See {gone.replacedBy}
              </Link>
            ) : null}
            <TextButton onClick={() => remove(courseId)}>
              Remove {courseId}
            </TextButton>
          </>
        ),
        key: `gone-${courseId}`,
        text: (
          <>
            <b>
              {courseId} {saved?.name}
            </b>{" "}
            isn’t in the course list any more. {gone ? `${gone.reason} ` : ""}
            {courseId} stays in your plan and still counts with the{" "}
            {saved?.credits} hp you saved.
          </>
        ),
      },
    ];
  }

  const course = courses?.get(courseId);
  const free = issue.givenIn.filter(
    (to) => course && findClashesWith(plan, course, to).length === 0
  );
  return [
    {
      action: (free.length > 0 ? free : issue.givenIn).map((to) => (
        <TextButton key={to} onClick={() => move(courseId, to)}>
          Move it to term {termNumber(to)}
        </TextButton>
      )),
      key: `term-${courseId}`,
      text: (
        <>
          <b>{courseId}</b>{" "}
          {describeNotGiven(course, issue, {
            name: termNumber,
            programme: programme
              ? { code: programme, kind: kindOf(programme) }
              : null,
            whose: "your",
          })}
          .
          {issue.otherAutumn
            ? " Ask your study counsellor whether you can take it then."
            : ""}
        </>
      ),
    },
  ];
}

/** Things the courses themselves say that a student must know before choosing them. */
function findCourseNotes({ courses, plan, programme }: Planning): Note[] {
  return MASTER_PROGRAM_TERMS.flatMap((term) =>
    (plan?.terms[term] ?? []).flatMap(({ id }): Note[] => {
      const course: ListedCourse | undefined = courses?.get(id);
      const notes: Note[] = [];
      if (course && NOTE_SAYS_NOT_GIVEN[id] === term) {
        // The note is one programme's own. Others can have the course then.
        const words = course.planNotes?.find(
          ({ programmes, text }) =>
            programme && programmes.includes(programme) && IS_GIVEN.test(text)
        )?.text;
        if (words) {
          notes.push({
            key: `note-${id}`,
            text: (
              <>
                <b>{id}</b> may not be given then. Your programme’s plan says:{" "}
                <q lang="sv">{words}</q>
              </>
            ),
          });
        }
      }
      if (course?.entryRequirements) {
        notes.push({
          key: `entry-${id}`,
          text: (
            <details>
              <summary>
                <b>{id}</b> has entry requirements
              </summary>
              {course.entryRequirements}
            </details>
          ),
        });
      }
      return notes;
    })
  );
}

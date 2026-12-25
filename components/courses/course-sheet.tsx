"use client";

import Link from "next/link";
import {
  type PlanContextValue,
  usePlan,
} from "@/components/plan/plan-provider";
import { Sheet, useLeavingSheet } from "@/components/ui/sheet";
import { getExcludedCourses } from "@/lib/course-conflict-utils";
import {
  describeCampus,
  describePart,
  EXAMS,
  LANGUAGES,
} from "@/lib/course-words";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import { shortenProgramme } from "@/lib/programme-search";
import { termNumber } from "@/lib/term-names";
import type { Course, ListedCourse } from "@/types/course";
import type { ProgrammeOption } from "./programme-choice";
import { TermOptions } from "./term-options";
import "./course-sheet.css";

type PlanNote = NonNullable<ListedCourse["planNotes"]>[number];

interface CourseSheetProps {
  course: Course | null;
  onClose: () => void;
  programmes: ProgrammeOption[];
  terms: Record<MasterProgramTerm, string>;
}

/** What a student needs to decide on a course, and what they can do with it: add, move, take out. */
export function CourseSheet(props: CourseSheetProps) {
  return useLeavingSheet(renderCourse(usePlan(), props));
}

function renderCourse(
  { add, courses, move, plan, programme, remove, termOf }: PlanContextValue,
  { course, onClose, programmes, terms }: CourseSheetProps
) {
  if (!(course && plan)) {
    return null;
  }
  const inTerm = termOf(course.id);
  const listed = courses?.get(course.id);
  const own = programmes.find(({ code }) => code === programme);
  const nameTerm = (term: MasterProgramTerm) => termNumber(term, own?.kind);
  const planned = new Set(
    Object.values(plan.terms).flatMap((term) => term.map(({ id }) => id))
  );
  const excluded = [
    ...new Set([
      ...getExcludedCourses(course),
      // It is often written on only one of the two courses.
      ...[...(courses?.values() ?? [])]
        .filter((other) => getExcludedCourses(other).includes(course.id))
        .map(({ id }) => id),
    ]),
  ].sort();

  return (
    <Sheet
      description={
        <>
          <span className="sheet-name">{course.name}</span>
          {listed && listed.nameSv !== course.name ? (
            <span className="sheet-swedish" lang="sv">
              {listed.nameSv}
            </span>
          ) : null}
        </>
      }
      footer={
        inTerm ? (
          <button
            className="button button-quiet"
            onClick={() => {
              remove(course.id);
              onClose();
            }}
            type="button"
          >
            Remove from the plan
          </button>
        ) : null
      }
      onClose={onClose}
      open
      title={<span className="code-title">{course.id}</span>}
    >
      <p className="course-facts">
        <span>{course.credits} hp</span> <span>{course.level}</span>{" "}
        {listed ? <span>{listed.levelCode}</span> : null}{" "}
        <span>{describeCampus(listed ?? course)}</span>
      </p>
      {listed ? (
        <Conditions course={listed} own={own} programmes={programmes} />
      ) : null}
      <TermOptions
        course={listed ?? course}
        inTerm={inTerm}
        nameTerm={nameTerm}
        onChoose={(version, term) => {
          if (inTerm) {
            move(course.id, term, version);
          } else {
            add(version, term, true);
          }
          onClose();
        }}
        plan={plan}
        terms={terms}
      />
      {listed ? (
        <Details
          course={listed}
          excluded={excluded}
          own={own}
          planned={planned}
          programmes={programmes}
        />
      ) : null}
    </Sheet>
  );
}

/** What decides whether the student may read it, so it comes before the buttons that add it. */
function Conditions({
  course,
  own,
  programmes,
}: {
  course: ListedCourse;
  own: ProgrammeOption | undefined;
  programmes: ProgrammeOption[];
}) {
  const notes = (course.planNotes ?? []).filter(
    ({ programmes: codes }) => own && codes.includes(own.code)
  );
  if (!course.entryRequirements && notes.length === 0) {
    return null;
  }
  return (
    <dl className="facts">
      {course.entryRequirements ? (
        <div>
          <dt>You must have</dt>
          <dd>{course.entryRequirements}</dd>
        </div>
      ) : null}
      {notes.map((note) => (
        <Note key={note.text} note={note} programmes={programmes} />
      ))}
    </dl>
  );
}

function Details({
  course,
  excluded,
  own,
  planned,
  programmes,
}: {
  course: ListedCourse;
  excluded: string[];
  own: ProgrammeOption | undefined;
  planned: ReadonlySet<string>;
  programmes: ProgrammeOption[];
}) {
  const parts = describePart(course, own);
  const clash = excluded.filter((id) => planned.has(id));
  // Those of the student's own programme stand above, in `Conditions`.
  const notes = (course.planNotes ?? []).filter(
    ({ programmes: codes }) => !(own && codes.includes(own.code))
  );
  const noteList = notes.map((note) => (
    <Note key={note.text} note={note} programmes={programmes} />
  ));
  const exams = course.examination
    .map((exam, index) => {
      const name = EXAMS[exam] ?? exam;
      return index > 0 ? name.toLowerCase() : name;
    })
    .join(", ");

  return (
    <>
      <dl className="facts">
        {own ? (
          <div>
            <dt>In your programme</dt>
            <dd>
              {parts.length > 0
                ? parts.map((part) => <p key={part}>{part}</p>)
                : `Not in the plan of ${shortenProgramme(own.name)}.${
                    own.kind === "master"
                      ? ""
                      : " To count it in your degree you apply to the programme board after passing it."
                  }`}
            </dd>
          </div>
        ) : null}
        {excluded.length > 0 ? (
          <div>
            <dt>Not together with</dt>
            <dd>
              {excluded.join(", ")}
              {clash.length > 0 ? (
                <p>
                  <b>{clash.join(" and ")} is in your plan.</b>
                </p>
              ) : null}
            </dd>
          </div>
        ) : null}
        {own ? null : noteList}
        {exams ? (
          <div>
            <dt>Examination</dt>
            <dd>{exams}</dd>
          </div>
        ) : null}
        {course.language ? (
          <div>
            <dt>Language</dt>
            <dd>{LANGUAGES[course.language] ?? course.language}</dd>
          </div>
        ) : null}
        {course.huvudomraden.length > 0 ? (
          <div>
            <dt>Huvudområde</dt>
            <dd lang="sv">{course.huvudomraden.join(", ")}</dd>
          </div>
        ) : null}
      </dl>
      {own && notes.length > 0 ? (
        <details className="more">
          <summary>Notes in other programmes’ plans</summary>
          <dl className="facts">{noteList}</dl>
        </details>
      ) : null}
      <p className="course-links">
        <Link className="text-link" href={`/course/${course.id}`}>
          Contents and entry requirements
        </Link>
        <a
          className="text-link"
          href={course.url}
          rel="noopener"
          target="_blank"
        >
          Syllabus on Studieinfo
        </a>
      </p>
    </>
  );
}

/** What a programme's plan says about the course, in its own words. */
function Note({
  note: { programmes: codes, standsOn, text },
  programmes,
}: {
  note: PlanNote;
  programmes: ProgrammeOption[];
}) {
  const find = (code: string) => programmes.find((one) => one.code === code);
  const names = codes.map((code) => shortenProgramme(find(code)?.name ?? code));
  const terms = [
    ...new Set(
      standsOn?.map(({ programme, term }) =>
        termNumber(term, find(programme)?.kind)
      )
    ),
  ];
  return (
    <div>
      <dt>
        Note in the plan of {names.join(", ")}
        {terms.length > 0 ? `, term ${terms.join(" and ")}` : ""}
      </dt>
      <dd>{text}</dd>
    </div>
  );
}

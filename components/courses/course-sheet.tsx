"use client";

import Link from "next/link";
import {
  type PlanContextValue,
  usePlan,
} from "@/components/plan/plan-provider";
import { Sheet, useLeavingSheet } from "@/components/ui/sheet";
import { getExcludedCourses } from "@/lib/course-conflict-utils";
import { describeCampus, describePart, EXAMS, LANGUAGES } from "@/lib/course-words";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import { shortenProgramme } from "@/lib/programme-search";
import { termNumber } from "@/lib/term-names";
import type { Course, ListedCourse } from "@/types/course";
import type { ProgrammeOption } from "./programme-choice";
import { TermOptions } from "./term-options";
import "./course-sheet.css";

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
          {course.name}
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
      <TermOptions
        course={listed ?? course}
        inTerm={inTerm}
        nameTerm={nameTerm}
        onChoose={(version, term) => {
          if (inTerm) {
            move(course.id, term, version);
          } else {
            add(version, term);
          }
          onClose();
        }}
        plan={plan}
        programme={programme}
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
  const notes = [...(course.planNotes ?? [])].sort(
    (a, b) =>
      Number(own ? b.programmes.includes(own.code) : 0) -
      Number(own ? a.programmes.includes(own.code) : 0)
  );
  const exams = course.examination.map((exam) => EXAMS[exam] ?? exam);

  return (
    <>
      <dl className="facts">
        {course.entryRequirements ? (
          <div>
            <dt>You must have</dt>
            <dd>{course.entryRequirements}</dd>
          </div>
        ) : null}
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
        {notes.map(({ programmes: codes, standsOn, text }) => (
          <div key={text}>
            <dt>
              Note in the plan of{" "}
              {codes
                .map((code) => {
                  const found = programmes.find((one) => one.code === code);
                  return found ? shortenProgramme(found.name) : code;
                })
                .join(", ")}
              {standsOn
                ? `, term ${[
                    ...new Set(
                      standsOn.map(({ programme, term }) =>
                        termNumber(
                          term,
                          programmes.find((one) => one.code === programme)?.kind
                        )
                      )
                    ),
                  ].join(" and ")}`
                : ""}
            </dt>
            <dd>{text}</dd>
          </div>
        ))}
        {exams.length > 0 ? (
          <div>
            <dt>Examination</dt>
            <dd>{exams.join(", ")}</dd>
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
      <p className="course-links">
        <Link className="text-link" href={`/course/${course.id}`}>
          Contents and prerequisites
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

"use client";

import { BookmarkSimpleIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { joinWords } from "@/components/plan/places";
import {
  type PlanContextValue,
  usePlan,
} from "@/components/plan/plan-provider";
import { Sheet, useLeavingSheet } from "@/components/ui/sheet";
import { getExcludedCourses } from "@/lib/course-conflict-utils";
import { startWalk } from "@/lib/course-walk";
import {
  describeCampus,
  describePart,
  EXAMS,
  LANGUAGES,
} from "@/lib/course-words";
import { useMaybe } from "@/lib/maybe-list";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import { shortenProgramme } from "@/lib/programme-search";
import { termNumber } from "@/lib/term-names";
import type { Course, ListedCourse } from "@/types/course";
import type { ProgrammeOption } from "./programme-choice";
import { TermOptions } from "./term-options";
import "./course-sheet.css";

type PlanNote = NonNullable<ListedCourse["planNotes"]>[number];

interface WalkedList {
  courses: { id: string }[] | null;
  label: string;
}

interface CourseSheetProps {
  course: Course | null;
  /** The list it was opened from. Without one it is the plan. */
  findList?: (id: string) => WalkedList | undefined;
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
  { course, findList, onClose, programmes, terms }: CourseSheetProps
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
        isFlying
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
      <p className="sheet-ways">
        {inTerm ? null : <Maybe id={course.id} />}
        <Link
          className="sheet-way"
          href={`/course/${course.id}`}
          onClick={() => {
            const list = findList?.(course.id);
            const walked = list?.courses ?? Object.values(plan.terms).flat();
            startWalk(
              walked.map(({ id }) => id),
              list?.label ?? "Your plan"
            );
          }}
        >
          More about it
        </Link>
      </p>
      {listed ? (
        <Details
          course={listed}
          excluded={excluded}
          own={own}
          planned={planned}
        />
      ) : null}
    </Sheet>
  );
}

/** One press, and the sheet stays: a mark is no decision. */
function Maybe({ id }: { id: string }) {
  const { has, toggle } = useMaybe();
  const isMaybe = has(id);
  return (
    <button
      aria-pressed={isMaybe}
      className="sheet-way"
      onClick={() => toggle(id)}
      type="button"
    >
      <BookmarkSimpleIcon
        aria-hidden="true"
        size={20}
        weight={isMaybe ? "fill" : "regular"}
      />
      Maybe
    </button>
  );
}

/** The source's own numbers. Nought scheduled means that nothing is planned yet. */
const describeHours = ({
  scheduled,
  self,
}: NonNullable<ListedCourse["hours"]>) =>
  scheduled
    ? `${scheduled} scheduled${self === null ? "" : `, ${self} on your own`}`
    : `${self ? `${self} in all, ` : ""}none scheduled yet`;

/** What decides whether the student may read it, so it comes before the buttons that add it. Notes from other programmes' plans stand on the course page. */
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
}: {
  course: ListedCourse;
  excluded: string[];
  own: ProgrammeOption | undefined;
  planned: ReadonlySet<string>;
}) {
  const parts = describePart(course, own);
  const clash = excluded.filter((id) => planned.has(id));
  const exams = course.examination
    .map((exam, index) => {
      const name = EXAMS[exam] ?? exam;
      return index > 0 ? name.toLowerCase() : name;
    })
    .join(", ");

  return (
    <>
      <dl className="facts facts-short">
        {own ? (
          <div className="facts-wide">
            <dt>In your programme</dt>
            <dd>
              {parts.length > 0
                ? parts.map((part) => <p key={part}>{part}</p>)
                : `Not in the plan of ${shortenProgramme(own.name)}.${
                    own.kind === "master"
                      ? " To count it in your degree you apply for it."
                      : " To count it in your degree you apply to the programme board after passing it."
                  }`}
            </dd>
          </div>
        ) : null}
        {excluded.length > 0 ? (
          <div className="facts-wide">
            <dt>Not together with</dt>
            <dd>
              {excluded.join(", ")}
              {clash.length > 0 ? (
                <p>
                  <b>
                    {joinWords(clash)} {clash.length > 1 ? "are" : "is"} in your
                    plan.
                  </b>
                </p>
              ) : null}
            </dd>
          </div>
        ) : null}
        {course.hours ? (
          <div>
            <dt>Hours</dt>
            <dd>{describeHours(course.hours)}</dd>
          </div>
        ) : null}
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
      <p className="course-links">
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
        {terms.length > 0 ? `, term ${joinWords(terms)}` : ""}
      </dt>
      <dd>{text}</dd>
    </div>
  );
}

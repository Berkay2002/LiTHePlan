"use client";

import { capitalise, describeTime } from "@/components/plan/places";
import {
  type PlanContextValue,
  usePlan,
} from "@/components/plan/plan-provider";
import { takenPlaces } from "@/components/plan/plan-questions";
import { CourseFigure } from "@/components/ui/figure";
import { Sheet, useLeavingSheet } from "@/components/ui/sheet";
import { getExcludedCourses } from "@/lib/course-conflict-utils";
import { findFits } from "@/lib/plan-checks";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import type { Course } from "@/types/course";
import "./courses.css";

interface CourseSheetProps {
  course: Course | null;
  onClose: () => void;
  terms: Record<MasterProgramTerm, string>;
}

/** Everything the list doesn't say about a course, and what you can do with it: add, move, take out. */
export function CourseSheet(props: CourseSheetProps) {
  return useLeavingSheet(renderCourse(usePlan(), props));
}

const PART: Record<string, string> = {
  C: "Compulsory",
  E: "Elective",
  V: "Voluntary, doesn’t count in the degree",
};

function renderCourse(
  { add, courses, move, plan, programme, remove, termOf }: PlanContextValue,
  { course, onClose, terms }: CourseSheetProps
) {
  if (!(course && plan)) {
    return null;
  }
  const inTerm = termOf(course.id);
  const listed = courses?.get(course.id);
  const fits = findFits(plan, course);
  // A course can stand in a term it isn't listed for; that term is still the one to show.
  const shown =
    inTerm && !fits.some(({ term }) => term === inTerm)
      ? [{ clashesWith: [] as string[], term: inTerm }, ...fits]
      : fits;
  const parts = new Set(
    listed?.inProgrammes
      .filter(({ code }) => code === programme)
      .map(({ ecv }) => PART[ecv] ?? "One of a group you choose from")
  );
  const excluded = getExcludedCourses(course);
  const facts = [
    `${course.credits} hp`,
    `${course.level}${listed ? ` (${listed.levelCode})` : ""}`,
    course.campus,
  ];

  return (
    <Sheet
      description={
        <>
          {course.name}
          {listed && listed.nameSv !== course.name ? (
            <span className="block text-(--soft)" lang="sv">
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
      <p className="course-facts">{facts.join(", ")}</p>
      <div className="term-options">
        {shown.map(({ clashesWith, term }) => {
          const isHere = term === inTerm;
          const place = (
            <>
              <CourseFigure
                course={course}
                taken={takenPlaces(
                  plan.terms[term].filter(({ id }) => id !== course.id),
                  term
                )}
                term={term}
              />
              <span>
                <b>
                  {isHere ? `In term ${term}` : ""}
                  {!isHere && inTerm ? `Move to term ${term}` : ""}
                  {inTerm ? "" : `Add to term ${term}`}
                </b>
                <span>{terms[term]}</span>
                <span>{capitalise(describeTime(course, term))}</span>
                {clashesWith.length > 0 ? (
                  <span className="mark">
                    Clashes with {clashesWith.join(" and ")}
                  </span>
                ) : null}
              </span>
            </>
          );
          return isHere ? (
            <div className="term-option term-option-here" key={term}>
              {place}
            </div>
          ) : (
            <button
              className="term-option"
              key={term}
              onClick={() => {
                if (inTerm) {
                  move(course.id, term);
                } else {
                  add(course, term);
                }
                onClose();
              }}
              type="button"
            >
              {place}
            </button>
          );
        })}
      </div>
      {parts.size > 0 ? (
        <p>{[...parts].join(" or ")} in your programme.</p>
      ) : null}
      {excluded.length > 0 ? (
        <p>Can’t count in a degree together with {excluded.join(", ")}.</p>
      ) : null}
      {listed ? (
        <a
          className="text-link justify-self-start"
          href={listed.url}
          rel="noopener"
          target="_blank"
        >
          Syllabus on Studieinfo
        </a>
      ) : null}
    </Sheet>
  );
}

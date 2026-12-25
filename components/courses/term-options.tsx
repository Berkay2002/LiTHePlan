import { Fragment } from "react";
import { joinWords } from "@/components/plan/places";
import { takenPlaces } from "@/components/plan/plan-questions";
import { CourseFigure } from "@/components/ui/figure";
import { FlyingPiece } from "@/components/ui/flying-piece";
import { occasionsIn, termsOf } from "@/lib/course-occasions";
import { describeOccasion } from "@/lib/course-words";
import { findClashesWith } from "@/lib/plan-checks";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import type { Course } from "@/types/course";
import type { StudentProfile } from "@/types/profile";
import { describeElsewhere } from "./row-state";

const capitalise = (text: string) => text[0].toUpperCase() + text.slice(1);

const describeStep = (isHere: boolean, isSameTerm: boolean) => {
  if (isHere) {
    return "In";
  }
  return isSameTerm ? "Change time in" : "Move to";
};

/** Every time a course can be read, drawn in the plan as it stands. A course given twice in a term has two. */
export function TermOptions({
  course,
  inTerm = null,
  isFlying,
  nameTerm,
  onChoose,
  plan,
  terms,
}: {
  course: Course;
  /** Where it stands now, if it is in the plan. */
  inTerm?: MasterProgramTerm | null;
  /** The first piece goes on to the course's page. */
  isFlying?: boolean;
  nameTerm: (term: MasterProgramTerm) => number;
  /** Gets the course with the chosen occasion first. */
  onChoose: (course: Course, term: MasterProgramTerm) => void;
  plan: StudentProfile;
  terms: Record<MasterProgramTerm, string>;
}) {
  const planned = inTerm
    ? plan.terms[inTerm].find(({ id }) => id === course.id)
    : undefined;
  const given = termsOf(course);
  // A course can stand in a term it isn't listed for; that term is still the one to show.
  const shown = inTerm && !given.includes(inTerm) ? [inTerm, ...given] : given;

  const options = shown.flatMap((term) => {
    const versions = occasionsIn(course, term);
    return versions.map((version) => ({
      clashesWith: findClashesWith(plan, version, term),
      isHere:
        term === inTerm &&
        (versions.length === 1 ||
          (planned !== undefined &&
            describeOccasion(planned, term) ===
              describeOccasion(version, term))),
      term,
      version,
    }));
  });

  return (
    <div className="term-options">
      {options.map(({ clashesWith, isHere, term, version }, index) => {
        const time = describeOccasion(version, term);
        const campus = version.offerings?.find(
          (offering) => offering.term === term
        )?.campus;
        const Piece = isFlying && index === 0 ? FlyingPiece : Fragment;
        const place = (
          <>
            <Piece>
              <CourseFigure
                course={version}
                taken={takenPlaces(
                  plan.terms[term].filter(({ id }) => id !== course.id),
                  term
                )}
                term={term}
              />
            </Piece>
            <span>
              <b>
                {inTerm ? describeStep(isHere, term === inTerm) : "Add to"} term{" "}
                {nameTerm(term)}
              </b>
              <span>{terms[term]}</span>
              <span>
                {capitalise(time)}
                {describeElsewhere(course, campus)}
              </span>
              {clashesWith.length > 0 ? (
                <span className="mark">
                  Clashes with {joinWords(clashesWith)}
                </span>
              ) : null}
            </span>
          </>
        );
        const key = `${term}-${time}`;
        return isHere ? (
          <div className="term-option term-option-here" key={key}>
            {place}
          </div>
        ) : (
          <button
            className="term-option"
            key={key}
            onClick={() => onChoose(version, term)}
            type="button"
          >
            {place}
          </button>
        );
      })}
    </div>
  );
}

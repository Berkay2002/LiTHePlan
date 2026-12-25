import { takenPlaces } from "@/components/plan/plan-questions";
import { CourseFigure } from "@/components/ui/figure";
import { describeOccasion } from "@/lib/course-words";
import { findOccasions, withOccasion } from "@/lib/occasions";
import { findFits } from "@/lib/plan-checks";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import type { Course } from "@/types/course";
import type { StudentProfile } from "@/types/profile";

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
  nameTerm,
  onChoose,
  plan,
  programme,
  terms,
}: {
  course: Course;
  /** Where it stands now, if it is in the plan. */
  inTerm?: MasterProgramTerm | null;
  nameTerm: (term: MasterProgramTerm) => number;
  /** Gets the course with the chosen occasion first. */
  onChoose: (course: Course, term: MasterProgramTerm) => void;
  plan: StudentProfile;
  programme: string | null;
  terms: Record<MasterProgramTerm, string>;
}) {
  const planned = inTerm
    ? plan.terms[inTerm].find(({ id }) => id === course.id)
    : undefined;
  const given = findFits(plan, course).map(({ term }) => term);
  // A course can stand in a term it isn't listed for; that term is still the one to show.
  const shown = inTerm && !given.includes(inTerm) ? [inTerm, ...given] : given;

  const options = shown.flatMap((term) => {
    const occasions = findOccasions(course, term, programme);
    const versions =
      occasions.length > 1
        ? occasions.map((occasion) => withOccasion(course, occasion))
        : [course];
    return versions.map((version) => ({
      clashesWith:
        findFits(plan, version).find((fit) => fit.term === term)?.clashesWith ??
        [],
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
      {options.map(({ clashesWith, isHere, term, version }) => {
        const time = describeOccasion(version, term);
        const campus = version.offerings?.find(
          (offering) => offering.term === term
        )?.campus;
        const place = (
          <>
            <CourseFigure
              course={version}
              taken={takenPlaces(
                plan.terms[term].filter(({ id }) => id !== course.id),
                term
              )}
              term={term}
            />
            <span>
              <b>
                {inTerm ? describeStep(isHere, term === inTerm) : "Add to"} term{" "}
                {nameTerm(term)}
              </b>
              <span>{terms[term]}</span>
              <span>
                {capitalise(time)}
                {campus === "Norrköping" ? ", Norrköping" : ""}
              </span>
              {clashesWith.length > 0 ? (
                <span className="mark">
                  Clashes with {clashesWith.join(" and ")}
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

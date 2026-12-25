"use client";

import { joinWords } from "@/components/plan/places";
import { useFreshPlan } from "@/components/plan/plan-provider";
import { Button } from "@/components/ui/button";
import { keepQuiet } from "@/components/ui/toast";
import { doCoursesConflict } from "@/lib/course-conflict-utils";
import { termsOf } from "@/lib/course-occasions";
import { forProgramme } from "@/lib/course-query";
import { findFits } from "@/lib/plan-checks";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import { kindOf, termNumber } from "@/lib/term-names";
import type { ListedCourse } from "@/types/course";

/** Choosing one of the compared courses into the plan, and how it stands to what is there. */
export function TakeOne({
  course: listed,
  forMasters,
}: {
  course: ListedCourse;
  /** All compared courses are for master's students only, so the page counts terms as they do. */
  forMasters: boolean;
}) {
  const { add, plan, programme, remove, termOf } = useFreshPlan();
  const nameTerm = (term: MasterProgramTerm) =>
    termNumber(term, kindOf(programme ?? (forMasters ? "6M" : "6C")));
  // The same rule as the page's answer: without a programme, no term that only master's programmes have
  const course = forProgramme(listed, programme);
  const { id } = course;
  const inTerm = termOf(id);
  const planned = Object.values(plan?.terms ?? {}).flat();

  const describe = () => {
    if (!plan) {
      return "";
    }
    if (inTerm) {
      return `In your plan, term ${nameTerm(inTerm)}`;
    }
    const excluded = planned.filter((other) =>
      doCoursesConflict(course, other)
    );
    if (excluded.length > 0) {
      return `Not together with ${joinWords(excluded.map((one) => one.id))}, which you have`;
    }
    const fits = findFits(plan, course);
    if (fits.every(({ clashesWith }) => clashesWith.length > 0)) {
      return `Clashes with ${joinWords([...new Set(fits.flatMap(({ clashesWith }) => clashesWith))])} in your plan`;
    }
    return planned.length > 0 ? "Fits your plan" : "";
  };

  const standing = describe();
  const clashes = standing.startsWith("Clashes");
  const terms = termsOf(course);
  return (
    <div className="take-one needs-script">
      {inTerm ? (
        <Button
          aria-label={`Remove ${id} from term ${nameTerm(inTerm)}`}
          onClick={() => {
            keepQuiet();
            remove(id);
          }}
          quiet
        >
          Remove from plan
        </Button>
      ) : (
        <Button
          aria-label={`Add to ${terms.length === 1 ? `term ${nameTerm(terms[0])}` : "my plan"}: ${id}`}
          disabled={!plan}
          onClick={() => {
            keepQuiet();
            add(course);
          }}
          quiet
        >
          {terms.length === 1
            ? `Add to term ${nameTerm(terms[0])}`
            : "Add to my plan"}
        </Button>
      )}
      {standing ? <p data-clash={clashes || undefined}>{standing}</p> : null}
    </div>
  );
}

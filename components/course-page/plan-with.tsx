"use client";

import { joinWords } from "@/components/plan/places";
import { usePlan } from "@/components/plan/plan-provider";
import { findArea, Needed } from "@/components/plan/plan-sums";
import { listWays } from "@/lib/course-page";
import { sayOnlyOne } from "@/lib/plan-exclusions";
import { COMMON_GOALS, type PlanGoals } from "@/lib/plan-goals";
import { type CompulsoryList, weighCourse } from "@/lib/plan-with";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import type { ListedCourse } from "@/types/course";

/** What the degree gets from this course: the plan's sums with it, and what they are without. */
export function PlanWith({
  compulsory,
  course,
  goals: allGoals,
  specialisations,
}: {
  /** The compulsory courses of each specialisation where this one is. */
  compulsory: CompulsoryList[];
  course: ListedCourse;
  goals: Record<string, PlanGoals>;
  /** The names of those that have the course, by code. */
  specialisations: Record<string, string>;
}) {
  const { plan, programme, termOf } = usePlan();
  const planned = new Set(
    MASTER_PROGRAM_TERMS.flatMap(
      (term) => plan?.terms[term].map(({ id }) => id) ?? []
    )
  );
  if (!plan) {
    return <div className="with-room" />;
  }
  if (planned.size === 0) {
    return null;
  }
  const goals = (programme && allGoals[programme]) || COMMON_GOALS;
  const [{ term }] = listWays(course);
  const { after, before, rivals } = weighCourse(
    plan,
    course,
    termOf(course.id) ?? term
  );
  const area = findArea(after, goals);
  const areaBefore =
    before.advancedByArea.find((one) => one.area === area?.area)?.credits ?? 0;
  // The one the plan is closest to: a course can be compulsory in five of them
  const [closest] = compulsory
    .filter((list) => list.programme === programme)
    .map(({ ids, specialisation }) => ({
      all: ids.length,
      have: ids.filter(
        (id) =>
          (id === course.id || planned.has(id)) && !after.leftOut.includes(id)
      ).length,
      specialisation,
    }))
    .sort((a, b) => b.have / b.all - a.have / a.all);
  const without = (now: number, then: number) =>
    now === then ? "the same without it" : `${then} without it`;
  const sayTotal = () => {
    if (after.uncountedCourses.includes(course.id)) {
      return "it doesn’t count in the degree";
    }
    if (rivals.length === 1) {
      return sayOnlyOne([rivals[0], course.id]);
    }
    return rivals.length > 1
      ? `${course.id} can’t count together with ${joinWords(rivals, "or")}`
      : without(after.totalCredits, before.totalCredits);
  };
  return (
    <section aria-labelledby="with-it" className="with">
      <h2 id="with-it">
        Your plan <span>with it</span>
      </h2>
      <ul>
        <li>
          <b>{after.totalCredits}</b>{" "}
          {after.totalCredits > goals.total ? (
            <>
              hp
              <Needed hp={goals.total} />
            </>
          ) : (
            `of ${goals.total} hp`
          )}
          <small>{sayTotal()}</small>
        </li>
        <li>
          <b>{after.advancedCredits}</b> hp{" "}
          <span lang="sv">avancerad nivå</span>
          {goals.advanced === null ? null : <Needed hp={goals.advanced} />}
          <small>
            {without(after.advancedCredits, before.advancedCredits)}
          </small>
        </li>
        {area ? (
          <li>
            <b>{area.credits}</b> hp in {area.area}
            <Needed hp={goals.area} />
            <small>{without(area.credits, areaBefore)}</small>
          </li>
        ) : null}
        {closest ? (
          <li>
            <b>{closest.have}</b> of {closest.all} compulsory courses
            <small>
              in {specialisations[closest.specialisation] ?? "a specialisation"}
            </small>
          </li>
        ) : null}
      </ul>
    </section>
  );
}

"use client";

import { usePlan } from "@/components/plan/plan-provider";
import { findArea } from "@/components/plan/plan-sums";
import { listWays } from "@/lib/course-page";
import { COMMON_GOALS, type PlanGoals } from "@/lib/plan-goals";
import { countCompulsory, weighCourse } from "@/lib/plan-with";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import type { ListedCourse } from "@/types/course";

/** What the degree gets from this course: the plan's sums with it, and what they are without. */
export function PlanWith({
  course,
  goals: allGoals,
  specialisations,
}: {
  course: ListedCourse;
  goals: Record<string, PlanGoals>;
  /** The names of those that have the course, by code. */
  specialisations: Record<string, string>;
}) {
  const { courses, plan, programme, termOf } = usePlan();
  const planned = new Set(
    MASTER_PROGRAM_TERMS.flatMap(
      (term) => plan?.terms[term].map(({ id }) => id) ?? []
    )
  );
  if (!(plan && (programme || planned.size > 0))) {
    return null;
  }
  const goals = (programme && allGoals[programme]) || COMMON_GOALS;
  const [{ term }] = listWays(course);
  const { after, before } = weighCourse(
    plan,
    course,
    termOf(course.id) ?? term
  );
  const isCounted = after.totalCredits > before.totalCredits;
  const area = findArea(after, goals);
  const areaBefore =
    before.advancedByArea.find((one) => one.area === area?.area)?.credits ?? 0;
  // The one the plan is closest to: a course can be compulsory in five of them
  const [closest] =
    programme && courses
      ? countCompulsory(course, programme, courses.values(), planned).sort(
          (a, b) => b.have / b.all - a.have / a.all
        )
      : [];
  const without = (now: number, then: number) =>
    now === then ? "the same without it" : `${then} without it`;
  return (
    <section aria-labelledby="with-it" className="with">
      <h2 id="with-it">
        Your plan <span>with it</span>
      </h2>
      <ul>
        <li>
          <b>{after.totalCredits}</b> of {goals.total} hp
          <small>
            {isCounted
              ? without(after.totalCredits, before.totalCredits)
              : "it doesn’t count in the degree"}
          </small>
        </li>
        <li>
          <b>{after.advancedCredits}</b>{" "}
          {goals.advanced === null ? "hp" : `of ${goals.advanced} hp`}{" "}
          <span lang="sv">avancerad nivå</span>
          <small>
            {without(after.advancedCredits, before.advancedCredits)}
          </small>
        </li>
        {area ? (
          <li>
            <b>{area.credits}</b> of {goals.area} hp in {area.area}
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

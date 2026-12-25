import type { ReactNode } from "react";
import { describePlaces, joinWords } from "@/components/plan/places";
import { describeNotGiven } from "@/lib/not-given";
import type { PlanIssue } from "@/lib/plan-checks";
import { describeExclusion } from "@/lib/plan-exclusions";
import {
  MASTER_PROGRAM_TARGET_CREDITS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import type { ProfileEvaluation } from "@/lib/profile-evaluation";
import type { SharedPlan } from "@/lib/shared-plan";
import type { Course, Programme } from "@/types/course";
import type { StudentProfile, StudentProfileTerms } from "@/types/profile";

/** The number the student knows a term by. */
export type NameTerm = (term: MasterProgramTerm) => number;

export const asProfile = (terms: StudentProfile["terms"]): StudentProfile => ({
  created_at: new Date(0),
  id: "shared",
  metadata: { advanced_credits: 0, is_valid: true, total_credits: 0 },
  name: "",
  terms,
  updated_at: new Date(0),
});

export const coursesIn = (terms: StudentProfileTerms) =>
  new Map(
    Object.values(terms)
      .flat()
      .map((course: Course) => [course.id, course])
  );

/** "Computer Science and Engineering", but "the Master's Programme in Design". */
export const nameInText = ({ name }: Pick<Programme, "name">): string =>
  name.replace(/^(?=Master)/, "the ");

export const countCourses = (count: number): string =>
  `${count} ${count === 1 ? "course" : "courses"}`;

/** What follows a sum of credits: "of 90 hp", or only "hp" once they are reached. */
export const unitOf = (total: number): string =>
  total < MASTER_PROGRAM_TARGET_CREDITS
    ? `of\u00a0${MASTER_PROGRAM_TARGET_CREDITS}\u00a0hp`
    : "hp";

export const describeLevel = (advanced: number): string =>
  advanced > 0 ? `${advanced}\u00a0avancerad\u00a0nivå` : "all grundnivå";

/** "48 of 90 hp, 42 avancerad nivå" */
export const describeSum = (total: number, advanced: number): string =>
  `${total}\u00a0${unitOf(total)}, ${describeLevel(advanced)}`;

/** `inPlan`: the courses in the plan, as its programme has them. */
export const describeIssue = (
  issue: PlanIssue,
  name: NameTerm,
  {
    inPlan,
    leftOut = [],
    programme,
  }: {
    inPlan: ReadonlyMap<string, Course>;
    /** What the sums beside it leave out. */
    leftOut?: string[];
    programme: Pick<Programme, "code" | "kind"> | null;
  }
): ReactNode => {
  switch (issue.type) {
    case "clash":
      return (
        <>
          <span className="mark">{joinWords(issue.courseIds)} clash</span>:{" "}
          {describePlaces(issue.places).replaceAll(
            /(block|period) /g,
            "$1\u00a0"
          )}
          .
        </>
      );
    case "excluded":
      return describeExclusion(issue.courseIds, leftOut);
    case "not-given":
      return `${issue.courseId} ${describeNotGiven(inPlan.get(issue.courseId), issue, { name, programme, whose: "this" })}.`;
    default:
      return `${issue.courseId} isn’t in the course list.`;
  }
};

export const formatDate = (day: string) =>
  new Date(day)
    .toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
      year: "numeric",
    })
    .replaceAll(" ", "\u00a0");

/** What the reader should know before the terms themselves. */
export const describeNotices = (
  { changes, complete, gone }: SharedPlan,
  issues: PlanIssue[],
  {
    leftOut,
    uncountedCourses: uncounted,
  }: Pick<ProfileEvaluation, "leftOut" | "uncountedCourses">
): ReactNode[] => {
  const isOne = changes.length === 1;
  const changed = joinWords(changes.map(({ courseId }) => courseId));
  return [
    !complete &&
      "A part of the link couldn’t be read, so something may be missing here.",
    gone.length > 0 &&
      `${gone.length} more ${gone.length === 1 ? "course isn’t" : "courses aren’t"} in the course list.`,
    changes.length > 0 &&
      `${changed} ${isOne ? "is" : "are"} different from when the plan was saved. You see ${isOne ? "it as it is" : "them as they are"} today.`,
    ...issues.flatMap((issue) =>
      issue.type === "excluded"
        ? describeExclusion(issue.courseIds, leftOut)
        : []
    ),
    uncounted.length > 0 &&
      `${joinWords(uncounted)} ${uncounted.length === 1 ? "is" : "are"} voluntary and not counted here.`,
  ].filter(Boolean);
};

import type { ReactNode } from "react";
import { describePlaces, joinWords } from "@/components/plan/places";
import type { PlanIssue } from "@/lib/plan-checks";
import {
  MASTER_PROGRAM_TARGET_CREDITS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import type { SharedPlan } from "@/lib/shared-plan";
import type { StudentProfile } from "@/types/profile";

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

export const describeIssue = (issue: PlanIssue, name: NameTerm): ReactNode => {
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
      return `${joinWords(issue.courseIds)} can’t both count in one degree.`;
    case "not-given":
      return `${issue.courseId} is given in ${issue.givenIn.length > 1 ? "terms" : "term"} ${joinWords(issue.givenIn.map(name))}, not in term ${name(issue.term)}.`;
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
  uncounted: string[],
  name: NameTerm
): ReactNode[] => {
  const isOne = changes.length === 1;
  const changed = joinWords(changes.map(({ courseId }) => courseId));
  return [
    !complete &&
      "A part of the link couldn’t be read, so something may be missing here.",
    gone.length > 0 &&
      `${gone.length} more ${gone.length === 1 ? "course isn’t" : "courses aren’t"} in the course list.`,
    changes.length > 0 &&
      `${changed} ${isOne ? "has" : "have"} changed since the plan was saved. You see ${isOne ? "it as it is" : "them as they are"} today.`,
    ...issues
      .filter(({ type }) => type === "excluded")
      .map((issue) => describeIssue(issue, name)),
    uncounted.length > 0 &&
      `${joinWords(uncounted)} ${uncounted.length === 1 ? "is" : "are"} voluntary and not counted here.`,
  ].filter(Boolean);
};
